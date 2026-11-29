import crypto from 'node:crypto';
import { PlacementOpportunity, OPPORTUNITY_STATUSES } from '../models/PlacementOpportunity.js';
import { PlacementApplication } from '../models/PlacementApplication.js';
import { StudentProfile } from '../models/StudentProfile.js';
import { Department } from '../models/Department.js';
import { User } from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { ROLES } from '../config/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { assertObjectId } from '../utils/queryHelpers.js';
import { uploadDocumentBuffer } from '../services/uploadService.js';

function isValidHttpUrl(val) {
  if (!val) return true;
  try {
    const u = new URL(String(val).trim());
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

async function syncOpportunityLifecycle() {
  const now = new Date();
  await Promise.all([
    PlacementOpportunity.updateMany(
      { status: 'Scheduled', scheduledPublishAt: { $lte: now } },
      { $set: { status: 'Published' } }
    ),
    PlacementOpportunity.updateMany(
      { status: 'Published', deadline: { $lt: now } },
      { $set: { status: 'Closed' } }
    ),
  ]);
}

function evaluateEligibility(profile, opp) {
  const reasons = [];
  if (!profile) {
    return { eligible: false, reasons: ['Student academic profile not initialized'] };
  }

  const academic = profile.academic || {};
  const deptId = String(academic.department?._id || academic.department || '');

  if (opp.eligibleDepartments?.length > 0) {
    const allowedDepts = opp.eligibleDepartments.map((d) => String(d._id || d));
    if (!deptId || !allowedDepts.includes(deptId)) {
      reasons.push('Department not in eligible list');
    }
  }

  if (opp.eligibleBranches?.length > 0) {
    const stuBranch = String(academic.branch || '').toLowerCase();
    const matched = opp.eligibleBranches.some((b) => stuBranch.includes(String(b).toLowerCase()));
    if (!matched) reasons.push(`Branch must be one of: ${opp.eligibleBranches.join(', ')}`);
  }

  if (opp.eligibleBatches?.length > 0) {
    if (!opp.eligibleBatches.includes(academic.batch)) {
      reasons.push(`Batch must be ${opp.eligibleBatches.join(' or ')}`);
    }
  }

  if (opp.eligibleSemesters?.length > 0) {
    if (!opp.eligibleSemesters.includes(academic.currentSemester)) {
      reasons.push(`Semester must be ${opp.eligibleSemesters.join(', ')}`);
    }
  }

  if (opp.minimumCGPA > 0) {
    const cgpa = Number(academic.currentCgpa ?? 0);
    if (cgpa < opp.minimumCGPA) {
      reasons.push(`Minimum CGPA required: ${opp.minimumCGPA}`);
    }
  }

  if (opp.maxBacklogs !== undefined && opp.maxBacklogs !== null) {
    const backlogs = Number(academic.backlogCount ?? 0);
    if (backlogs > opp.maxBacklogs) {
      reasons.push(`Maximum active backlogs allowed: ${opp.maxBacklogs}`);
    }
  }

  if (profile.placement?.eligibilityStatus === 'Not Eligible') {
    reasons.push('Marked Not Eligible by Placement Cell');
  }

  return { eligible: reasons.length === 0, reasons };
}

async function emitDirectNotifications({ recipientIds, sender, title, message, category, priority, actionUrl, io }) {
  const uniqueIds = [...new Set((recipientIds || []).map(String).filter(Boolean))];
  if (uniqueIds.length === 0) return;

  const batchId = `PLC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const docs = uniqueIds.map((uid) => ({
    batchId,
    title,
    message,
    category: category || 'Placement & Internship',
    priority: priority || 'Normal',
    senderId: sender?._id || null,
    senderRole: sender?.role || 'System',
    senderName: sender?.name || 'Training & Placement Cell',
    recipientUser: uid,
    deliveryStatus: 'Delivered',
    relatedRoute: actionUrl || '/placements',
    actionUrl: actionUrl || '/placements',
  }));

  const created = await Notification.insertMany(docs);
  if (io) {
    for (const n of created) {
      io.to(`user:${n.recipientUser}`).emit('notification:new', n);
    }
  }
}

async function resolveAuthority(user) {
  const isSuperAdmin = user.role === ROLES.SUPER_ADMIN;
  const isDeptAdmin = user.role === ROLES.DEPARTMENT_ADMIN;
  const hodDept = await Department.findOne({ hod: user._id }).select('_id code name').lean();
  const isHod = Boolean(hodDept);
  const deptId = hodDept?._id || user.department || null;

  return {
    isSuperAdmin,
    isDeptAdmin,
    isHod,
    isFaculty: user.role === ROLES.FACULTY,
    isStudent: user.role === ROLES.STUDENT,
    deptId: deptId ? String(deptId) : null,
  };
}

function assertOpportunityAccess(auth, opp) {
  if (auth.isSuperAdmin) return;
  const assignedFac = (opp.assignedFaculty || []).map((f) => String(f._id || f));
  const assignedHod = (opp.assignedHods || []).map((h) => String(h._id || h));
  const isAssigned =
    assignedFac.includes(String(auth.userId)) || assignedHod.includes(String(auth.userId));

  const oppDepts = (opp.eligibleDepartments || []).map((d) => String(d._id || d));
  const deptMatch = oppDepts.length === 0 || (auth.deptId && oppDepts.includes(auth.deptId));

  if (!isAssigned && !deptMatch) {
    throw new ApiError(403, 'Access denied: opportunity is outside your department or assignment');
  }
}

async function getEligibleStudentProfilesForOpportunity(opp, scopedDeptId = null) {
  const filter = {};
  if (scopedDeptId) {
    filter['academic.department'] = scopedDeptId;
  } else if (opp.eligibleDepartments?.length > 0) {
    filter['academic.department'] = { $in: opp.eligibleDepartments.map((d) => d._id || d) };
  }

  const profiles = await StudentProfile.find(filter)
    .populate('user', 'userCode name email phone avatarUrl role status department')
    .populate('academic.department', 'code name')
    .lean();

  return profiles.filter((p) => p.user?.role === 'Student' && evaluateEligibility(p, opp).eligible);
}

export async function createOpportunity(req, res, next) {
  try {
    const body = req.body || {};
    if (!body.companyName || !body.jobRole || !body.description || !body.deadline) {
      throw new ApiError(400, 'companyName, jobRole, description, and deadline are required');
    }
    if (body.externalRegistrationUrl && !isValidHttpUrl(body.externalRegistrationUrl)) {
      throw new ApiError(400, 'Invalid externalRegistrationUrl');
    }
    if (body.companyWebsite && !isValidHttpUrl(body.companyWebsite)) {
      throw new ApiError(400, 'Invalid companyWebsite URL');
    }

    const opp = await PlacementOpportunity.create({
      opportunityCode: `PLC-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      companyName: String(body.companyName).trim(),
      companyLogo: String(body.companyLogo || '').trim(),
      companyWebsite: String(body.companyWebsite || '').trim(),
      jobRole: String(body.jobRole).trim(),
      description: String(body.description).trim(),
      opportunityType: body.opportunityType || 'Full-time',
      location: String(body.location || '').trim(),
      workMode: body.workMode || 'On-site',
      eligibleDepartments: Array.isArray(body.eligibleDepartments) ? body.eligibleDepartments.filter(Boolean) : [],
      eligibleBranches: Array.isArray(body.eligibleBranches) ? body.eligibleBranches : [],
      eligibleAcademicYears: Array.isArray(body.eligibleAcademicYears) ? body.eligibleAcademicYears : [],
      eligibleBatches: Array.isArray(body.eligibleBatches) ? body.eligibleBatches : [],
      eligibleSemesters: Array.isArray(body.eligibleSemesters) ? body.eligibleSemesters : [],
      minimumCGPA: Number(body.minimumCGPA || 0),
      maxBacklogs: Number(body.maxBacklogs ?? 0),
      requiredSkills: Array.isArray(body.requiredSkills) ? body.requiredSkills : [],
      requiredQualifications: String(body.requiredQualifications || '').trim(),
      salary: String(body.salary || '').trim(),
      stipend: String(body.stipend || '').trim(),
      selectionProcess: String(body.selectionProcess || '').trim(),
      registrationType: body.registrationType || 'Internal',
      externalRegistrationUrl: String(body.externalRegistrationUrl || '').trim(),
      dynamicFormFields: Array.isArray(body.dynamicFormFields) ? body.dynamicFormFields : [],
      requiredDocuments: Array.isArray(body.requiredDocuments) ? body.requiredDocuments : [],
      additionalInstructions: String(body.additionalInstructions || '').trim(),
      startDate: body.startDate || new Date(),
      deadline: new Date(body.deadline),
      scheduledPublishAt: body.scheduledPublishAt ? new Date(body.scheduledPublishAt) : null,
      assignedHods: Array.isArray(body.assignedHods) ? body.assignedHods.filter(Boolean) : [],
      assignedFaculty: Array.isArray(body.assignedFaculty) ? body.assignedFaculty.filter(Boolean) : [],
      createdBy: req.user._id,
      status: OPPORTUNITY_STATUSES.includes(body.status) ? body.status : 'Published',
    });

    if (opp.status === 'Published') {
      const eligibleProfiles = await getEligibleStudentProfilesForOpportunity(opp);
      const studentUserIds = eligibleProfiles.map((p) => p.user?._id).filter(Boolean);
      const staffIds = [...(opp.assignedFaculty || []), ...(opp.assignedHods || [])];

      await Promise.all([
        emitDirectNotifications({
          recipientIds: studentUserIds,
          sender: req.user,
          title: `New Opportunity: ${opp.companyName} — ${opp.jobRole}`,
          message: `You are eligible for ${opp.companyName} (${opp.opportunityType}). Apply before ${new Date(opp.deadline).toLocaleDateString('en-GB')}.`,
          priority: 'High',
          actionUrl: '/placements',
          io: req.app?.get('io'),
        }),
        emitDirectNotifications({
          recipientIds: staffIds,
          sender: req.user,
          title: `Assigned Placement Coordinator: ${opp.companyName}`,
          message: `You have been assigned to track ${opp.companyName} (${opp.jobRole}) registrations.`,
          priority: 'Normal',
          actionUrl: '/placements',
          io: req.app?.get('io'),
        }),
      ]);
    }

    const populated = await PlacementOpportunity.findById(opp._id)
      .populate('eligibleDepartments', 'code name')
      .populate('assignedFaculty', 'name email')
      .populate('assignedHods', 'name email')
      .lean();

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Placement opportunity created successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function listOpportunities(req, res, next) {
  try {
    await syncOpportunityLifecycle();
    const auth = await resolveAuthority(req.user);
    const filter = {};

    if (auth.isStudent) {
      filter.status = { $in: ['Published', 'Closed'] };
    } else if (!auth.isSuperAdmin) {
      filter.$or = [
        { assignedFaculty: req.user._id },
        { assignedHods: req.user._id },
        { eligibleDepartments: { $size: 0 } },
        ...(auth.deptId ? [{ eligibleDepartments: auth.deptId }] : []),
      ];
    }

    if (req.query.status && OPPORTUNITY_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }
    if (req.query.opportunityType) {
      filter.opportunityType = req.query.opportunityType;
    }

    const list = await PlacementOpportunity.find(filter)
      .populate('eligibleDepartments', 'code name')
      .populate('assignedFaculty', 'name email')
      .populate('assignedHods', 'name email')
      .sort({ deadline: 1, createdAt: -1 })
      .lean();

    return sendSuccess(res, {
      message: 'Placement opportunities fetched',
      data: list,
    });
  } catch (err) {
    return next(err);
  }
}

export async function listEligibleOpportunitiesForStudent(req, res, next) {
  try {
    await syncOpportunityLifecycle();
    const profile = await StudentProfile.findOne({ user: req.user._id })
      .populate('academic.department', 'code name')
      .lean();

    const opportunities = await PlacementOpportunity.find({
      status: { $in: ['Published', 'Closed'] },
    })
      .populate('eligibleDepartments', 'code name')
      .sort({ deadline: 1, createdAt: -1 })
      .lean();

    const myApps = await PlacementApplication.find({ studentId: req.user._id }).lean();
    const appByOpp = new Map(myApps.map((a) => [String(a.opportunityId), a]));

    const enriched = opportunities.map((opp) => {
      const check = evaluateEligibility(profile, opp);
      return {
        ...opp,
        eligible: check.eligible,
        eligibilityReasons: check.reasons,
        myApplication: appByOpp.get(String(opp._id)) || null,
      };
    });

    return sendSuccess(res, {
      message: 'Eligible placement opportunities fetched',
      data: enriched,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getOpportunityById(req, res, next) {
  try {
    await syncOpportunityLifecycle();
    assertObjectId(req.params.id, 'opportunity ID');
    const opp = await PlacementOpportunity.findById(req.params.id)
      .populate('eligibleDepartments', 'code name')
      .populate('assignedFaculty', 'name email')
      .populate('assignedHods', 'name email')
      .lean();
    if (!opp) throw new ApiError(404, 'Placement opportunity not found');

    return sendSuccess(res, { message: 'Opportunity fetched', data: opp });
  } catch (err) {
    return next(err);
  }
}

export async function updateOpportunity(req, res, next) {
  try {
    assertObjectId(req.params.id, 'opportunity ID');
    const opp = await PlacementOpportunity.findById(req.params.id);
    if (!opp) throw new ApiError(404, 'Placement opportunity not found');

    const body = req.body || {};
    if (body.externalRegistrationUrl && !isValidHttpUrl(body.externalRegistrationUrl)) {
      throw new ApiError(400, 'Invalid externalRegistrationUrl');
    }

    Object.assign(opp, body);
    await opp.save();

    const populated = await PlacementOpportunity.findById(opp._id)
      .populate('eligibleDepartments', 'code name')
      .populate('assignedFaculty', 'name email')
      .populate('assignedHods', 'name email')
      .lean();

    return sendSuccess(res, { message: 'Opportunity updated', data: populated });
  } catch (err) {
    return next(err);
  }
}

export async function updateOpportunityStatus(req, res, next) {
  try {
    assertObjectId(req.params.id, 'opportunity ID');
    const opp = await PlacementOpportunity.findById(req.params.id);
    if (!opp) throw new ApiError(404, 'Placement opportunity not found');

    const { status, deadline } = req.body || {};
    if (status && OPPORTUNITY_STATUSES.includes(status)) {
      opp.status = status;
    }
    if (deadline) {
      opp.deadline = new Date(deadline);
      if (opp.status === 'Closed' && opp.deadline > new Date()) {
        opp.status = 'Published';
      }
    }
    await opp.save();

    return sendSuccess(res, { message: 'Opportunity status updated', data: opp });
  } catch (err) {
    return next(err);
  }
}

export async function applyToOpportunity(req, res, next) {
  try {
    await syncOpportunityLifecycle();
    assertObjectId(req.params.id, 'opportunity ID');
    const opp = await PlacementOpportunity.findById(req.params.id);
    if (!opp) throw new ApiError(404, 'Placement opportunity not found');

    if (opp.status !== 'Published' || new Date(opp.deadline) < new Date()) {
      throw new ApiError(400, 'Registration for this opportunity is closed');
    }

    const profile = await StudentProfile.findOne({ user: req.user._id })
      .populate('user', 'name email phone userCode')
      .populate('academic.department', 'code name')
      .lean();

    const { eligible, reasons } = evaluateEligibility(profile, opp);
    if (!eligible) {
      throw new ApiError(403, `Not eligible: ${reasons.join('; ')}`);
    }

    const snapshot = {
      name: profile.user?.name || req.user.name,
      enrollmentNumber: profile.personal?.enrollmentNumber || profile.user?.userCode || '',
      email: profile.user?.email || req.user.email,
      phone: profile.user?.phone || '',
      departmentId: profile.academic?.department?._id || null,
      departmentCode: profile.academic?.department?.code || '',
      branch: profile.academic?.branch || '',
      semester: profile.academic?.currentSemester || '',
      academicYear: profile.academic?.academicYear || '',
      batch: profile.academic?.batch || '',
      cgpa: profile.academic?.currentCgpa ?? null,
      backlogCount: profile.academic?.backlogCount ?? 0,
    };

    const existing = await PlacementApplication.findOne({
      opportunityId: opp._id,
      studentId: req.user._id,
    });

    const isExternal = opp.registrationType === 'External';
    const externalAction = req.body?.externalAction || 'submitted'; // 'opened' | 'submitted'

    if (existing) {
      if (
        isExternal &&
        existing.registrationStatus === 'External Link Opened' &&
        externalAction === 'submitted'
      ) {
        existing.registrationStatus = 'Awaiting Confirmation';
        existing.verificationStatus = 'Pending';
        existing.submittedAt = new Date();
        existing.answers = req.body?.answers || existing.answers;
        existing.auditLogs.push({
          action: 'EXTERNAL_SUBMITTED',
          actor: req.user._id,
          actorName: req.user.name,
          details: 'Student marked external application as submitted',
        });
        await existing.save();

        await emitDirectNotifications({
          recipientIds: opp.assignedFaculty,
          sender: req.user,
          title: `External Registration Claim: ${opp.companyName}`,
          message: `${snapshot.name} (${snapshot.enrollmentNumber}) marked external registration submitted for verification.`,
          actionUrl: '/placements',
          io: req.app?.get('io'),
        });

        return sendSuccess(res, {
          message: 'External submission recorded. Awaiting faculty verification.',
          data: existing,
        });
      }

      throw new ApiError(409, 'You have already registered for this opportunity');
    }

    // Validate required dynamic form fields for Internal registration
    const answers = req.body?.answers || {};
    if (!isExternal && Array.isArray(opp.dynamicFormFields)) {
      for (const field of opp.dynamicFormFields) {
        if (field.required && !String(answers[field.key] ?? '').trim()) {
          throw new ApiError(400, `Required field missing: ${field.label}`);
        }
      }
    }

    const regStatus = isExternal
      ? externalAction === 'opened'
        ? 'External Link Opened'
        : 'Awaiting Confirmation'
      : 'Registered';

    const appDoc = await PlacementApplication.create({
      applicationId: `APP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      opportunityId: opp._id,
      studentId: req.user._id,
      studentSnapshot: snapshot,
      answers,
      resumeUrl: req.body?.resumeUrl || profile.placement?.resumeUrl || '',
      registrationMethod: opp.registrationType,
      registrationStatus: regStatus,
      verificationStatus: 'Pending',
      submittedAt: regStatus === 'External Link Opened' ? null : new Date(),
      auditLogs: [
        {
          action: 'CREATED',
          actor: req.user._id,
          actorName: req.user.name,
          details: `Application ${regStatus}`,
        },
      ],
    });

    if (regStatus !== 'External Link Opened') {
      await Promise.all([
        emitDirectNotifications({
          recipientIds: [req.user._id],
          sender: null,
          title: `Application Confirmed: ${opp.companyName}`,
          message: `Application ${appDoc.applicationId} for ${opp.jobRole} (${regStatus}).`,
          actionUrl: '/placements',
          io: req.app?.get('io'),
        }),
        emitDirectNotifications({
          recipientIds: opp.assignedFaculty,
          sender: req.user,
          title: `New Registration: ${opp.companyName}`,
          message: `${snapshot.name} (${snapshot.enrollmentNumber}) registered for ${opp.jobRole}.`,
          actionUrl: '/placements',
          io: req.app?.get('io'),
        }),
      ]);
    }

    return sendSuccess(res, {
      statusCode: 201,
      message:
        regStatus === 'External Link Opened'
          ? 'External link logged. Please mark as submitted once you complete the external form.'
          : 'Application submitted successfully',
      data: appDoc,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMyApplications(req, res, next) {
  try {
    const apps = await PlacementApplication.find({ studentId: req.user._id })
      .populate('opportunityId', 'companyName jobRole opportunityType deadline status registrationType externalRegistrationUrl')
      .sort({ createdAt: -1 })
      .lean();
    return sendSuccess(res, { message: 'Applications fetched', data: apps });
  } catch (err) {
    return next(err);
  }
}

export async function uploadApplicationDocument(req, res, next) {
  try {
    if (!req.file) throw new ApiError(400, 'Please select a document to upload');
    assertObjectId(req.params.id, 'application ID');
    const appDoc = await PlacementApplication.findById(req.params.id);
    if (!appDoc) throw new ApiError(404, 'Application not found');

    if (String(appDoc.studentId) !== String(req.user._id)) {
      throw new ApiError(403, 'Permission denied');
    }

    const url = await uploadDocumentBuffer(req.file, 'placement-docs');
    appDoc.uploadedDocuments.push({
      name: req.body?.docName || req.file.originalname || 'Document',
      url,
      uploadedAt: new Date(),
    });
    await appDoc.save();

    return sendSuccess(res, { message: 'Document uploaded', data: appDoc });
  } catch (err) {
    return next(err);
  }
}

export async function getOpportunityTracking(req, res, next) {
  try {
    await syncOpportunityLifecycle();
    assertObjectId(req.params.id, 'opportunity ID');
    const opp = await PlacementOpportunity.findById(req.params.id).lean();
    if (!opp) throw new ApiError(404, 'Opportunity not found');

    const auth = await resolveAuthority(req.user);
    auth.userId = req.user._id;
    assertOpportunityAccess(auth, opp);

    const scopedDept = auth.isSuperAdmin ? null : auth.deptId;
    const eligibleProfiles = await getEligibleStudentProfilesForOpportunity(opp, scopedDept);

    const appFilter = { opportunityId: opp._id };
    if (scopedDept) {
      appFilter['studentSnapshot.departmentId'] = scopedDept;
    }
    const applications = await PlacementApplication.find(appFilter).lean();
    const appByStudent = new Map(applications.map((a) => [String(a.studentId), a]));

    const rows = eligibleProfiles.map((p) => {
      const uid = String(p.user._id);
      const app = appByStudent.get(uid) || null;
      return {
        studentId: uid,
        name: p.user.name,
        email: p.user.email,
        phone: p.user.phone || '',
        enrollmentNumber: p.personal?.enrollmentNumber || p.user.userCode || '—',
        departmentCode: p.academic?.department?.code || '—',
        branch: p.academic?.branch || '—',
        semester: p.academic?.currentSemester || '—',
        cgpa: p.academic?.currentCgpa ?? null,
        application: app,
        registrationStatus: app ? app.registrationStatus : 'Not Registered',
        verificationStatus: app ? app.verificationStatus : 'Pending',
        submittedAt: app?.submittedAt || null,
        hasResume: Boolean(app?.resumeUrl || p.placement?.resumeUrl),
      };
    });

    const totalEligible = rows.length;
    const registeredRows = rows.filter((r) => r.registrationStatus !== 'Not Registered');
    const verifiedCount = rows.filter((r) => r.verificationStatus === 'Verified').length;
    const pendingCount = totalEligible - registeredRows.length;
    const awaitingCount = rows.filter((r) => r.registrationStatus === 'Awaiting Confirmation').length;
    const completionPct = totalEligible > 0 ? Math.round((registeredRows.length / totalEligible) * 100) : 0;

    return sendSuccess(res, {
      message: 'Registration tracking fetched',
      data: {
        opportunity: opp,
        stats: {
          totalEligible,
          totalRegistered: registeredRows.length,
          pendingRegistrations: pendingCount,
          awaitingConfirmation: awaitingCount,
          verifiedRegistrations: verifiedCount,
          completionPercentage: completionPct,
        },
        students: rows,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function verifyApplication(req, res, next) {
  try {
    assertObjectId(req.params.id, 'application ID');
    const appDoc = await PlacementApplication.findById(req.params.id);
    if (!appDoc) throw new ApiError(404, 'Application not found');

    const opp = await PlacementOpportunity.findById(appDoc.opportunityId).lean();
    const auth = await resolveAuthority(req.user);
    auth.userId = req.user._id;
    assertOpportunityAccess(auth, opp);

    if (!auth.isSuperAdmin && String(appDoc.studentSnapshot?.departmentId || '') !== auth.deptId) {
      throw new ApiError(403, 'Cannot verify students outside your department');
    }

    const decision = req.body?.verificationStatus === 'Rejected' ? 'Rejected' : 'Verified';
    appDoc.verificationStatus = decision;
    appDoc.registrationStatus = decision;
    appDoc.verifiedBy = req.user._id;
    appDoc.verifiedAt = new Date();
    appDoc.remarks = String(req.body?.remarks || '').trim();
    appDoc.auditLogs.push({
      action: `VERIFICATION_${decision.toUpperCase()}`,
      actor: req.user._id,
      actorName: req.user.name,
      details: appDoc.remarks || `Marked ${decision}`,
    });
    await appDoc.save();

    await emitDirectNotifications({
      recipientIds: [appDoc.studentId],
      sender: req.user,
      title: `Application ${decision}: ${opp.companyName}`,
      message: `Your application (${appDoc.applicationId}) for ${opp.jobRole} was marked ${decision}.`,
      priority: decision === 'Rejected' ? 'High' : 'Normal',
      actionUrl: '/placements',
      io: req.app?.get('io'),
    });

    return sendSuccess(res, { message: `Application ${decision}`, data: appDoc });
  } catch (err) {
    return next(err);
  }
}

export async function sendPendingReminders(req, res, next) {
  try {
    assertObjectId(req.params.id, 'opportunity ID');
    const opp = await PlacementOpportunity.findById(req.params.id).lean();
    if (!opp) throw new ApiError(404, 'Opportunity not found');

    const auth = await resolveAuthority(req.user);
    auth.userId = req.user._id;
    assertOpportunityAccess(auth, opp);

    const scopedDept = auth.isSuperAdmin ? null : auth.deptId;
    const eligibleProfiles = await getEligibleStudentProfilesForOpportunity(opp, scopedDept);
    const apps = await PlacementApplication.find({ opportunityId: opp._id }).select('studentId').lean();
    const registeredSet = new Set(apps.map((a) => String(a.studentId)));

    const pendingIds = eligibleProfiles
      .map((p) => String(p.user._id))
      .filter((uid) => !registeredSet.has(uid));

    await emitDirectNotifications({
      recipientIds: pendingIds,
      sender: req.user,
      title: `Reminder: ${opp.companyName} Registration Closing Soon`,
      message: `You have not yet registered for ${opp.companyName} (${opp.jobRole}). Deadline: ${new Date(opp.deadline).toLocaleDateString('en-GB')}.`,
      priority: 'High',
      actionUrl: '/placements',
      io: req.app?.get('io'),
    });

    return sendSuccess(res, {
      message: `Sent reminders to ${pendingIds.length} pending student(s)`,
      data: { remindedCount: pendingIds.length },
    });
  } catch (err) {
    return next(err);
  }
}

export async function exportOpportunityCsv(req, res, next) {
  try {
    assertObjectId(req.params.id, 'opportunity ID');
    const opp = await PlacementOpportunity.findById(req.params.id).lean();
    if (!opp) throw new ApiError(404, 'Opportunity not found');

    const auth = await resolveAuthority(req.user);
    auth.userId = req.user._id;
    assertOpportunityAccess(auth, opp);

    const appFilter = { opportunityId: opp._id };
    if (!auth.isSuperAdmin) appFilter['studentSnapshot.departmentId'] = auth.deptId;

    const apps = await PlacementApplication.find(appFilter).lean();
    const header = ['Application ID', 'Name', 'Enrollment', 'Branch', 'Semester', 'CGPA', 'Email', 'Phone', 'Status', 'Verification'];
    const rows = apps.map((a) => [
      a.applicationId,
      a.studentSnapshot?.name || '',
      a.studentSnapshot?.enrollmentNumber || '',
      a.studentSnapshot?.branch || '',
      a.studentSnapshot?.semester || '',
      a.studentSnapshot?.cgpa ?? '',
      a.studentSnapshot?.email || '',
      a.studentSnapshot?.phone || '',
      a.registrationStatus,
      a.verificationStatus,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${opp.companyName.replace(/\s+/g, '_')}_registrations.csv"`);
    return res.status(200).send(csv);
  } catch (err) {
    return next(err);
  }
}

export async function getPlacementAnalytics(req, res, next) {
  try {
    await syncOpportunityLifecycle();
    const auth = await resolveAuthority(req.user);
    const oppFilter = {};
    if (!auth.isSuperAdmin && auth.deptId) {
      oppFilter.$or = [{ eligibleDepartments: { $size: 0 } }, { eligibleDepartments: auth.deptId }];
    }

    const [opportunities, applications, departments] = await Promise.all([
      PlacementOpportunity.find(oppFilter).lean(),
      PlacementApplication.find(
        !auth.isSuperAdmin && auth.deptId ? { 'studentSnapshot.departmentId': auth.deptId } : {}
      ).lean(),
      Department.find({}).select('code name').lean(),
    ]);

    const activeOpportunities = opportunities.filter((o) => o.status === 'Published').length;
    const totalRegistrations = applications.filter((a) => a.registrationStatus !== 'External Link Opened').length;
    const verifiedRegistrations = applications.filter((a) => a.verificationStatus === 'Verified').length;

    const byCompany = opportunities.map((o) => {
      const count = applications.filter((a) => String(a.opportunityId) === String(o._id)).length;
      return { companyName: o.companyName, jobRole: o.jobRole, status: o.status, deadline: o.deadline, registrations: count };
    });

    const byDepartment = departments.map((d) => ({
      code: d.code,
      name: d.name,
      registrations: applications.filter((a) => String(a.studentSnapshot?.departmentId) === String(d._id)).length,
    }));

    return sendSuccess(res, {
      message: 'Placement analytics fetched',
      data: {
        activeOpportunities,
        totalOpportunities: opportunities.length,
        totalRegistrations,
        verifiedRegistrations,
        byCompany,
        byDepartment,
      },
    });
  } catch (err) {
    return next(err);
  }
}
