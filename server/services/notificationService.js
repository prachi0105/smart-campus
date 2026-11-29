import crypto from 'node:crypto';
import {
  Notification,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_PRIORITIES,
} from '../models/Notification.js';
import { User } from '../models/User.js';
import { Department } from '../models/Department.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { ApiError } from '../utils/ApiError.js';
import { assertObjectId } from '../utils/queryHelpers.js';

/**
 * Determines whether the authenticated user is an HOD of any department.
 */
async function resolveSenderContext(user) {
  const hodDept = await Department.findOne({ hod: user._id }).select('_id code name').lean();
  const effectiveDeptId = user.department || hodDept?._id || null;
  const isSuperAdmin = user.role === 'Super Admin';
  const isHod = Boolean(hodDept);
  const isDeptAdmin = user.role === 'Department Admin';
  const isFaculty = user.role === 'Faculty';

  return {
    isSuperAdmin,
    isHod,
    isDeptAdmin,
    isFaculty,
    effectiveDeptId: effectiveDeptId ? String(effectiveDeptId) : null,
  };
}

/**
 * Resolves deduplicated recipient User documents based on sender role,
 * target group, and academic/department filters.
 */
async function resolveAuthorizedRecipients(sender, payload) {
  const ctx = await resolveSenderContext(sender);
  if (!ctx.isSuperAdmin && !ctx.isHod && !ctx.isDeptAdmin && !ctx.isFaculty) {
    throw new ApiError(403, 'Students are not authorized to send mass notifications');
  }

  const {
    recipientType = 'department_students',
    departmentId = null,
    branch = '',
    academicYear = '',
    semester = '',
    section = '',
    batch = '',
    selectedUserIds = [],
    recipientUser = null,
    recipientDepartment = null,
  } = payload;

  // Enforce department ownership for non-Super-Admin senders
  let scopedDeptId = departmentId || recipientDepartment || null;
  if (scopedDeptId) {
    assertObjectId(scopedDeptId, 'department ID');
    scopedDeptId = String(scopedDeptId);
  }

  if (!ctx.isSuperAdmin) {
    if (!ctx.effectiveDeptId) {
      throw new ApiError(403, 'Your account is not assigned to a department');
    }
    if (scopedDeptId && scopedDeptId !== ctx.effectiveDeptId) {
      throw new ApiError(403, 'Permission denied: cannot send notifications outside your department');
    }
    scopedDeptId = ctx.effectiveDeptId;
  }

  // Validate Faculty scope (Students in own department only)
  if (ctx.isFaculty && !ctx.isHod) {
    const allowedFacultyTargets = new Set([
      'department_students',
      'academic_group',
      'selected_users',
    ]);
    if (!allowedFacultyTargets.has(recipientType)) {
      throw new ApiError(403, 'Faculty can only notify students in their department or assigned classes');
    }
  }

  // Explicit single user or selected users
  const explicitIds = [
    ...(recipientUser ? [recipientUser] : []),
    ...(Array.isArray(selectedUserIds) ? selectedUserIds : []),
  ].filter(Boolean);

  if (recipientType === 'selected_users' || (explicitIds.length > 0 && !recipientType)) {
    if (explicitIds.length === 0) {
      throw new ApiError(400, 'Please select at least one recipient');
    }
    explicitIds.forEach((id) => assertObjectId(id, 'recipient user ID'));
    const userFilter = { _id: { $in: explicitIds }, status: { $in: ['Active', 'active'] } };
    if (!ctx.isSuperAdmin) {
      userFilter.department = ctx.effectiveDeptId;
      if (ctx.isFaculty && !ctx.isHod) {
        userFilter.role = 'Student';
      }
    }
    const found = await User.find(userFilter).select('_id role department name').lean();
    if (found.length === 0) {
      throw new ApiError(403, 'No eligible recipients found within your authorized scope');
    }
    return found;
  }

  // Role/group-based resolution
  const userQuery = { status: { $in: ['Active', 'active'] } };
  let needStudentFilter = false;

  switch (recipientType) {
    case 'all_hods': {
      if (!ctx.isSuperAdmin) throw new ApiError(403, 'Only Super Admin can message all HODs');
      const depts = await Department.find({ hod: { $ne: null } }).select('hod').lean();
      const hodIds = depts.map((d) => d.hod).filter(Boolean);
      userQuery._id = { $in: hodIds };
      break;
    }
    case 'department_admins': {
      if (!ctx.isSuperAdmin) throw new ApiError(403, 'Only Super Admin can message all Department Admins');
      userQuery.role = 'Department Admin';
      if (scopedDeptId) userQuery.department = scopedDeptId;
      break;
    }
    case 'all_faculty': {
      if (!ctx.isSuperAdmin) throw new ApiError(403, 'Only Super Admin can message all Faculty campus-wide');
      userQuery.role = 'Faculty';
      if (scopedDeptId) userQuery.department = scopedDeptId;
      break;
    }
    case 'all_students': {
      if (!ctx.isSuperAdmin) throw new ApiError(403, 'Only Super Admin can message all Students campus-wide');
      userQuery.role = 'Student';
      if (scopedDeptId) userQuery.department = scopedDeptId;
      needStudentFilter = Boolean(branch || academicYear || semester || section || batch);
      break;
    }
    case 'all_campus': {
      if (!ctx.isSuperAdmin) throw new ApiError(403, 'Only Super Admin can send campus-wide broadcasts');
      if (scopedDeptId) userQuery.department = scopedDeptId;
      break;
    }
    case 'department_faculty': {
      if (!scopedDeptId) throw new ApiError(400, 'Department is required');
      userQuery.role = 'Faculty';
      userQuery.department = scopedDeptId;
      break;
    }
    case 'department_students':
    case 'academic_group': {
      userQuery.role = 'Student';
      if (scopedDeptId) userQuery.department = scopedDeptId;
      needStudentFilter = Boolean(branch || academicYear || semester || section || batch);
      break;
    }
    case 'department_all':
    case 'department': {
      if (!scopedDeptId) throw new ApiError(400, 'Department is required');
      userQuery.department = scopedDeptId;
      break;
    }
    default:
      throw new ApiError(400, `Unsupported recipientType: ${recipientType}`);
  }

  let users = await User.find(userQuery).select('_id role department name').lean();

  if (needStudentFilter && users.length > 0) {
    const profileFilter = { user: { $in: users.map((u) => u._id) } };
    if (branch) profileFilter['academic.branch'] = new RegExp(String(branch).trim(), 'i');
    if (academicYear) profileFilter['academic.academicYear'] = String(academicYear).trim();
    if (semester) profileFilter['academic.currentSemester'] = String(semester).trim();
    if (section) profileFilter['academic.section'] = String(section).trim().toUpperCase();
    if (batch) profileFilter['academic.batch'] = String(batch).trim();

    const matchingProfiles = await StudentProfile.find(profileFilter).select('user').lean();
    const allowedUserIds = new Set(matchingProfiles.map((p) => String(p.user)));
    users = users.filter((u) => allowedUserIds.has(String(u._id)));
  }

  // Deduplicate by user ID
  const deduped = new Map();
  users.forEach((u) => deduped.set(String(u._id), u));
  return Array.from(deduped.values());
}

/**
 * Validates, persists recipient-specific notification records in MongoDB,
 * and emits real-time Socket.IO events to online recipients.
 */
export async function sendRoleBasedNotification({ sender, payload, io = null }) {
  const title = String(payload?.title || '').trim();
  const message = String(payload?.message || '').trim();
  const category = payload?.category || 'General';
  const priority = payload?.priority || 'Normal';
  const actionUrl = String(payload?.actionUrl || payload?.relatedRoute || '/notifications').trim();
  const attachmentUrl = String(payload?.attachmentUrl || '').trim();

  if (!title) throw new ApiError(400, 'Notification title is required');
  if (!message) throw new ApiError(400, 'Notification message is required');
  if (!NOTIFICATION_CATEGORIES.includes(category)) {
    throw new ApiError(400, 'Invalid notification category');
  }
  if (!NOTIFICATION_PRIORITIES.includes(priority)) {
    throw new ApiError(400, 'Invalid notification priority');
  }

  const scheduledAt = payload?.scheduledAt ? new Date(payload.scheduledAt) : null;
  const expiresAt = payload?.expiresAt ? new Date(payload.expiresAt) : null;
  const now = new Date();
  const isScheduledFuture = scheduledAt && !Number.isNaN(scheduledAt.getTime()) && scheduledAt > now;

  const recipients = await resolveAuthorizedRecipients(sender, payload);
  if (recipients.length === 0) {
    throw new ApiError(400, 'No active recipients matched the selected criteria');
  }

  const batchId = `NTF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const deliveryStatus = isScheduledFuture ? 'Scheduled' : 'Delivered';
  const senderCtx = await resolveSenderContext(sender);

  const docs = recipients.map((rec) => ({
    batchId,
    title,
    message,
    category,
    priority,
    senderId: sender._id,
    senderRole: senderCtx.isHod && sender.role === 'Faculty' ? 'HOD' : sender.role,
    senderName: sender.name,
    departmentId: payload?.departmentId || rec.department || sender.department || null,
    recipientUser: rec._id,
    recipientDepartment: rec.department || null,
    recipientRole: rec.role,
    recipientGroup: payload?.recipientType || 'direct',
    scheduledAt: isScheduledFuture ? scheduledAt : null,
    expiresAt: expiresAt && !Number.isNaN(expiresAt.getTime()) ? expiresAt : null,
    isRead: false,
    readAt: null,
    deliveryStatus,
    relatedRoute: actionUrl,
    actionUrl,
    attachmentUrl,
  }));

  const created = await Notification.insertMany(docs);

  if (!isScheduledFuture && io) {
    for (const item of created) {
      io.to(`user:${item.recipientUser}`).emit('notification:new', item);
    }
  }

  return {
    batchId,
    deliveryStatus,
    recipientCount: created.length,
    notifications: created,
  };
}

/**
 * Promotes due scheduled notifications to Delivered and notifies online users.
 */
export async function deliverDueScheduledNotifications(io = null) {
  const now = new Date();
  const due = await Notification.find({
    deliveryStatus: 'Scheduled',
    scheduledAt: { $lte: now },
  }).lean();

  if (due.length === 0) return 0;

  const dueIds = due.map((d) => d._id);
  await Notification.updateMany(
    { _id: { $in: dueIds } },
    { $set: { deliveryStatus: 'Delivered' } }
  );

  if (io) {
    for (const item of due) {
      io.to(`user:${item.recipientUser}`).emit('notification:new', {
        ...item,
        deliveryStatus: 'Delivered',
      });
    }
  }

  return due.length;
}
