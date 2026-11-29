import {
  Notice,
  NOTICE_STATUSES,
  NOTICE_PRIORITIES,
  NOTICE_CATEGORIES,
  NOTICE_AUDIENCES,
} from '../models/Notice.js';
import { DisplayScreen } from '../models/DisplayScreen.js';
import { Department } from '../models/Department.js';
import { User } from '../models/User.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { Notification } from '../models/Notification.js';
import { ROLES } from '../config/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  assertObjectId,
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
  assertDepartmentAccess,
} from '../utils/queryHelpers.js';
import { validateNoticeDates } from '../validators/domainValidators.js';
import { sendRoleBasedNotification } from '../services/notificationService.js';

async function resolveNoticeAuthority(user) {
  const isSuperAdmin = user.role === ROLES.SUPER_ADMIN;
  const hodDept = await Department.findOne({ hod: user._id }).select('_id code name').lean();
  const isHod = Boolean(hodDept);
  const isDeptAdmin = user.role === ROLES.DEPARTMENT_ADMIN;
  const assignedDeptId = hodDept?._id || user.department || null;

  return {
    isSuperAdmin,
    isHod,
    isDeptAdmin,
    canManageNotices: isSuperAdmin || isHod || isDeptAdmin,
    assignedDeptId: assignedDeptId ? String(assignedDeptId) : null,
  };
}

function mapNoticeGroupToNotificationType(recipientGroup, isSuperAdmin) {
  switch (recipientGroup) {
    case 'department_faculty':
      return isSuperAdmin ? 'all_faculty' : 'department_faculty';
    case 'department_students':
      return isSuperAdmin ? 'all_students' : 'department_students';
    case 'academic_group':
      return 'academic_group';
    case 'selected_users':
      return 'selected_users';
    case 'all_hods':
      return 'all_hods';
    default:
      return isSuperAdmin ? 'all_campus' : 'department_all';
  }
}

export async function listNotices(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const auth = await resolveNoticeAuthority(req.user);
    const andConditions = [];

    if (!auth.canManageNotices) {
      // Students & non-HOD Faculty: active published notices only
      andConditions.push({ status: 'Published' });
      andConditions.push({ publishDate: { $lte: new Date() } });
      andConditions.push({ expiryDate: { $gte: new Date() } });
      andConditions.push({
        $or: [
          { department: null },
          ...(auth.assignedDeptId ? [{ department: auth.assignedDeptId }] : []),
        ],
      });

      if (req.user.role === ROLES.STUDENT) {
        andConditions.push({ audience: { $in: ['All', 'Students', 'Specific Department'] } });
      } else if (req.user.role === ROLES.FACULTY) {
        andConditions.push({ audience: { $in: ['All', 'Faculty', 'Specific Department'] } });
      }

      // If notice targets specific users, restrict to those users
      andConditions.push({
        $or: [{ targetUsers: { $size: 0 } }, { targetUsers: req.user._id }],
      });
    } else if (!auth.isSuperAdmin) {
      // HOD / Department Admin: All-Campus + own department notices
      andConditions.push({
        $or: [
          { department: null },
          ...(auth.assignedDeptId ? [{ department: auth.assignedDeptId }] : []),
        ],
      });
      if (req.query.status) andConditions.push({ status: req.query.status });
    } else {
      // Super Admin
      if (req.query.department) {
        if (req.query.department === 'all' || req.query.department === 'null') {
          andConditions.push({ department: null });
        } else {
          assertObjectId(req.query.department, 'department');
          andConditions.push({ department: req.query.department });
        }
      }
      if (req.query.status) andConditions.push({ status: req.query.status });
    }

    if (req.query.category) andConditions.push({ category: req.query.category });
    if (req.query.priority) andConditions.push({ priority: req.query.priority });
    if (req.query.search) {
      const regex = new RegExp(escapeRegex(req.query.search), 'i');
      andConditions.push({ $or: [{ title: regex }, { description: regex }] });
    }

    const filter = andConditions.length > 0 ? { $and: andConditions } : {};

    let notices = await Notice.find(filter)
      .populate('department', 'code name building')
      .populate('createdBy', 'name email role')
      .sort({ pinned: -1, publishDate: -1 })
      .lean();

    // Fine-grained academic scope filtering for Students (semester / section / branch)
    if (req.user.role === ROLES.STUDENT) {
      const profile = await StudentProfile.findOne({ user: req.user._id })
        .select('academic')
        .lean();
      const stuSem = String(profile?.academic?.currentSemester || '').toLowerCase();
      const stuSec = String(profile?.academic?.section || '').toLowerCase();
      const stuBranch = String(profile?.academic?.branch || '').toLowerCase();

      notices = notices.filter((n) => {
        const sc = n.targetScope || {};
        if (sc.semester && stuSem && sc.semester.toLowerCase() !== stuSem) return false;
        if (sc.section && stuSec && sc.section.toLowerCase() !== stuSec) return false;
        if (sc.branch && stuBranch && !stuBranch.includes(sc.branch.toLowerCase())) return false;
        return true;
      });
    }

    const total = notices.length;
    const paged = notices.slice(skip, skip + limit);

    return sendSuccess(res, {
      message: 'Notices fetched successfully',
      data: paged,
      meta: buildPaginationMeta({ page, limit, total }),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getNoticeById(req, res, next) {
  try {
    assertObjectId(req.params.id, 'notice ID');
    const notice = await Notice.findById(req.params.id)
      .populate('department', 'code name building')
      .populate('createdBy', 'name email role')
      .lean();

    if (!notice) {
      throw new ApiError(404, 'Notice not found');
    }

    if (req.user.role !== ROLES.SUPER_ADMIN && notice.department) {
      assertDepartmentAccess(req, notice.department?._id || notice.department);
    }

    return sendSuccess(res, {
      message: 'Notice fetched successfully',
      data: notice,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getNoticeDeliveryStats(req, res, next) {
  try {
    assertObjectId(req.params.id, 'notice ID');
    const notice = await Notice.findById(req.params.id).lean();
    if (!notice) throw new ApiError(404, 'Notice not found');

    const auth = await resolveNoticeAuthority(req.user);
    if (!auth.canManageNotices) throw new ApiError(403, 'Permission denied');
    if (!auth.isSuperAdmin && (!notice.department || String(notice.department) !== auth.assignedDeptId)) {
      throw new ApiError(403, 'Cannot view delivery stats for another department');
    }

    if (!notice.notificationBatchId) {
      return sendSuccess(res, {
        message: 'Delivery stats fetched',
        data: { totalIntended: 0, deliveredCount: 0, readCount: 0, unreadCount: 0 },
      });
    }

    const records = await Notification.find({ batchId: notice.notificationBatchId })
      .select('isRead deliveryStatus')
      .lean();
    const totalIntended = records.length;
    const readCount = records.filter((r) => r.isRead).length;
    const deliveredCount = records.filter((r) => r.deliveryStatus !== 'Scheduled').length;

    return sendSuccess(res, {
      message: 'Delivery stats fetched',
      data: {
        totalIntended,
        deliveredCount,
        readCount,
        unreadCount: totalIntended - readCount,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createNotice(req, res, next) {
  try {
    const auth = await resolveNoticeAuthority(req.user);
    if (!auth.canManageNotices) {
      throw new ApiError(403, 'Unauthorized to publish official notices');
    }

    const { title, description, category, priority, status, audience, publishDate, expiryDate } =
      req.body;
    if (!title || !description || !publishDate || !expiryDate) {
      throw new ApiError(400, 'title, description, publishDate, and expiryDate are required');
    }

    const { publishDate: pDate, expiryDate: eDate } = validateNoticeDates(publishDate, expiryDate);

    let departmentId = null;
    if (auth.isSuperAdmin) {
      if (req.body.department && req.body.department !== 'All Campus' && req.body.department !== 'all') {
        assertObjectId(req.body.department, 'department');
        const dept = await Department.findById(req.body.department);
        if (!dept) throw new ApiError(400, 'Department does not exist');
        departmentId = dept._id;
      }
    } else {
      // HOD or Department Admin: strictly locked to their own assigned department
      if (!auth.assignedDeptId) {
        throw new ApiError(403, 'No department assigned to your account');
      }
      if (
        req.body.department === null ||
        req.body.department === 'All Campus' ||
        req.body.department === 'all'
      ) {
        throw new ApiError(403, 'HOD / Department Admin cannot publish college-wide notices');
      }
      if (req.body.department && String(req.body.department) !== auth.assignedDeptId) {
        throw new ApiError(403, 'HOD / Department Admin cannot publish notices for another department');
      }
      departmentId = auth.assignedDeptId;
    }

    // Validate selected targetUsers belong to the authorized department
    let targetUsers = Array.isArray(req.body.targetUsers) ? req.body.targetUsers.filter(Boolean) : [];
    if (targetUsers.length > 0) {
      targetUsers.forEach((uid) => assertObjectId(uid, 'target user ID'));
      if (!auth.isSuperAdmin) {
        const outsideCount = await User.countDocuments({
          _id: { $in: targetUsers },
          department: { $ne: departmentId },
        });
        if (outsideCount > 0) {
          throw new ApiError(403, 'Cannot target users outside your assigned department');
        }
      }
    }

    const targetScope = {
      recipientGroup: String(req.body?.targetScope?.recipientGroup || 'all'),
      branch: String(req.body?.targetScope?.branch || '').trim(),
      semester: String(req.body?.targetScope?.semester || '').trim(),
      academicYear: String(req.body?.targetScope?.academicYear || '').trim(),
      section: String(req.body?.targetScope?.section || '').trim().toUpperCase(),
    };

    const notice = await Notice.create({
      noticeCode: req.body.noticeCode ? String(req.body.noticeCode).trim().toUpperCase() : undefined,
      title: String(title).trim(),
      description: String(description).trim(),
      category: category && NOTICE_CATEGORIES.includes(category) ? category : 'General',
      priority: priority && NOTICE_PRIORITIES.includes(priority) ? priority : 'Normal',
      status: status && NOTICE_STATUSES.includes(status) ? status : 'Published',
      audience: audience && NOTICE_AUDIENCES.includes(audience) ? audience : 'All',
      department: departmentId,
      createdBy: req.user._id,
      publishDate: pDate,
      expiryDate: eDate,
      pinned: Boolean(req.body.pinned),
      attachmentUrl: req.body.attachmentUrl || '',
      attachmentName: req.body.attachmentName || '',
      targetScope,
      targetUsers,
      auditLogs: [
        {
          action: 'CREATED',
          actor: req.user._id,
          actorName: req.user.name,
          details: `Created notice (${status || 'Published'})`,
        },
      ],
    });

    // Dispatch persisted + Socket.IO notifications when published
    if (notice.status === 'Published') {
      try {
        const notifRes = await sendRoleBasedNotification({
          sender: req.user,
          io: req.app?.get('io'),
          payload: {
            title: notice.title,
            message: notice.description,
            category: notice.priority === 'Urgent' ? 'Urgent Alert' : 'Department Announcement',
            priority: notice.priority === 'Urgent' ? 'Critical' : notice.priority === 'Important' ? 'High' : 'Normal',
            recipientType: mapNoticeGroupToNotificationType(targetScope.recipientGroup, auth.isSuperAdmin),
            departmentId: departmentId ? String(departmentId) : null,
            branch: targetScope.branch,
            semester: targetScope.semester,
            academicYear: targetScope.academicYear,
            section: targetScope.section,
            selectedUserIds: targetUsers.map(String),
            actionUrl: '/notices',
          },
        });
        notice.notificationBatchId = notifRes.batchId;
        await notice.save();
      } catch {
        // Non-blocking if no matching recipients exist yet
      }
    }

    const populated = await Notice.findById(notice._id)
      .populate('department', 'code name building')
      .populate('createdBy', 'name email role')
      .lean();

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Notice created successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateNotice(req, res, next) {
  try {
    const auth = await resolveNoticeAuthority(req.user);
    if (!auth.canManageNotices) {
      throw new ApiError(403, 'Unauthorized to update notices');
    }

    assertObjectId(req.params.id, 'notice ID');
    const notice = await Notice.findById(req.params.id).populate('createdBy', 'role');
    if (!notice) {
      throw new ApiError(404, 'Notice not found');
    }

    if (!auth.isSuperAdmin) {
      if (!notice.department || String(notice.department) !== auth.assignedDeptId) {
        throw new ApiError(403, 'Cannot edit notices outside your assigned department');
      }
      if (notice.createdBy?.role === ROLES.SUPER_ADMIN) {
        throw new ApiError(403, 'HOD / Department Admin cannot modify Super Admin notices');
      }
    }

    if (req.body.publishDate || req.body.expiryDate) {
      const pDate = req.body.publishDate || notice.publishDate;
      const eDate = req.body.expiryDate || notice.expiryDate;
      const valid = validateNoticeDates(pDate, eDate);
      notice.publishDate = valid.publishDate;
      notice.expiryDate = valid.expiryDate;
    }

    if (req.body.title) notice.title = String(req.body.title).trim();
    if (req.body.description) notice.description = String(req.body.description).trim();
    if (req.body.category && NOTICE_CATEGORIES.includes(req.body.category)) notice.category = req.body.category;
    if (req.body.priority && NOTICE_PRIORITIES.includes(req.body.priority)) notice.priority = req.body.priority;
    if (req.body.status && NOTICE_STATUSES.includes(req.body.status)) notice.status = req.body.status;
    if (req.body.audience && NOTICE_AUDIENCES.includes(req.body.audience)) notice.audience = req.body.audience;
    if (req.body.pinned !== undefined) notice.pinned = Boolean(req.body.pinned);
    if (req.body.attachmentUrl !== undefined) notice.attachmentUrl = req.body.attachmentUrl;
    if (req.body.attachmentName !== undefined) notice.attachmentName = req.body.attachmentName;

    notice.auditLogs.push({
      action: 'UPDATED',
      actor: req.user._id,
      actorName: req.user.name,
      details: `Updated notice (${notice.status})`,
    });

    await notice.save();

    const populated = await Notice.findById(notice._id)
      .populate('department', 'code name building')
      .populate('createdBy', 'name email role')
      .lean();

    return sendSuccess(res, {
      message: 'Notice updated successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteNotice(req, res, next) {
  try {
    const auth = await resolveNoticeAuthority(req.user);
    if (!auth.canManageNotices) {
      throw new ApiError(403, 'Unauthorized to delete notices');
    }

    assertObjectId(req.params.id, 'notice ID');
    const notice = await Notice.findById(req.params.id).populate('createdBy', 'role');
    if (!notice) {
      throw new ApiError(404, 'Notice not found');
    }

    if (!auth.isSuperAdmin) {
      if (!notice.department || String(notice.department) !== auth.assignedDeptId) {
        throw new ApiError(403, 'Cannot delete notices outside your assigned department');
      }
      if (notice.createdBy?.role === ROLES.SUPER_ADMIN) {
        throw new ApiError(403, 'HOD / Department Admin cannot delete Super Admin notices');
      }
    }

    await DisplayScreen.updateMany(
      { 'playlist.noticeId': notice._id },
      { $pull: { playlist: { noticeId: notice._id } } }
    );

    await Notice.findByIdAndDelete(notice._id);

    return sendSuccess(res, {
      message: 'Notice deleted and purged from all display screen playlists',
      data: { id: notice._id },
    });
  } catch (err) {
    return next(err);
  }
}
