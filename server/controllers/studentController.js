import { StudentProfile } from '../models/StudentProfile.js';
import { User } from '../models/User.js';
import { Department } from '../models/Department.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import { assertObjectId, buildPaginationMeta, parsePagination } from '../utils/queryHelpers.js';
import { uploadDocumentBuffer, uploadImageBuffer } from '../services/uploadService.js';

function isValidHttpUrl(value) {
  if (!value) return true;
  try {
    const parsed = new URL(String(value).trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function assertUrlsValid(obj, fields) {
  for (const field of fields) {
    if (obj?.[field] && !isValidHttpUrl(obj[field])) {
      throw new ApiError(400, `Invalid URL format for ${field}. Must start with http:// or https://`);
    }
  }
}

function sanitizeProfileForViewer(profileDoc, viewer) {
  const obj = typeof profileDoc.toObject === 'function' ? profileDoc.toObject() : { ...profileDoc };
  const ownerId = String(obj.user?._id || obj.user);
  const isOwner = ownerId === String(viewer._id);
  const isSuperAdmin = viewer.role === 'Super Admin';

  // Mask sensitive personal information for non-owners & non-Super-Admins
  if (!isOwner && !isSuperAdmin && obj.personal) {
    obj.personal = {
      enrollmentNumber: obj.personal.enrollmentNumber || '',
      universityRegNumber: obj.personal.universityRegNumber || '',
      city: obj.personal.city || '',
      state: obj.personal.state || '',
    };
    obj.guardian = undefined;
  }
  return obj;
}

async function ensureStudentProfile(userId) {
  let profile = await StudentProfile.findOne({ user: userId })
    .populate('user', 'userCode name email phone avatarUrl role status department')
    .populate({
      path: 'academic.department',
      select: 'code name building hod',
      populate: { path: 'hod', select: 'name email' },
    });

  if (!profile) {
    const user = await User.findById(userId).select('department name email userCode');
    if (!user) {
      throw new ApiError(404, 'User account not found');
    }
    const dept = user.department ? await Department.findById(user.department).lean() : null;
    profile = await StudentProfile.create({
      user: user._id,
      personal: {
        enrollmentNumber: user.userCode || '',
      },
      academic: {
        department: dept?._id || null,
        branch: dept?.name || '',
      },
    });
    profile = await StudentProfile.findById(profile._id)
      .populate('user', 'userCode name email phone avatarUrl role status department')
      .populate({
        path: 'academic.department',
        select: 'code name building hod',
        populate: { path: 'hod', select: 'name email' },
      });
  }
  return profile;
}

async function resolveTargetStudentUserId(idOrUserId) {
  assertObjectId(idOrUserId, 'student ID');
  const byProfile = await StudentProfile.findById(idOrUserId).select('user').lean();
  if (byProfile) return byProfile.user;
  return idOrUserId;
}

function assertDepartmentAccess(viewer, profile) {
  if (viewer.role === 'Super Admin') return;
  const ownerId = String(profile.user?._id || profile.user);
  if (ownerId === String(viewer._id)) return;
  const profileDeptId = String(profile.academic?.department?._id || profile.academic?.department || '');
  const viewerDeptId = String(viewer.department || '');
  if (!viewerDeptId || profileDeptId !== viewerDeptId) {
    throw new ApiError(403, 'Access denied: student belongs to another department');
  }
}

export async function getMyStudentProfile(req, res, next) {
  try {
    const profile = await ensureStudentProfile(req.user._id);
    return sendSuccess(res, {
      message: 'Student profile fetched successfully',
      data: sanitizeProfileForViewer(profile, req.user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMyStudentProfile(req, res, next) {
  try {
    const profile = await ensureStudentProfile(req.user._id);
    const { personal, guardian, user: userPatch, professionalLinks, placement, academic } = req.body || {};

    // Allow student to update their own display name and phone number on User record
    if (userPatch && typeof userPatch === 'object') {
      const userDoc = await User.findById(req.user._id);
      if (userDoc) {
        if (userPatch.name !== undefined) {
          const cleanName = String(userPatch.name).trim();
          if (cleanName.length < 2 || cleanName.length > 120) {
            throw new ApiError(400, 'Full name must be between 2 and 120 characters');
          }
          userDoc.name = cleanName;
        }
        if (userPatch.phone !== undefined) {
          userDoc.phone = String(userPatch.phone).trim();
        }
        await userDoc.save();
      }
    }

    if (personal && typeof personal === 'object') {
      // enrollmentNumber & universityRegNumber are admin-controlled and protected
      const allowedPersonal = [
        'dateOfBirth',
        'gender',
        'personalEmail',
        'alternateMobile',
        'currentAddress',
        'permanentAddress',
        'city',
        'state',
        'pinCode',
        'bloodGroup',
        'fatherName',
        'motherName',
      ];
      for (const key of allowedPersonal) {
        if (personal[key] !== undefined) {
          profile.personal[key] = personal[key] === '' && key === 'dateOfBirth' ? null : personal[key];
        }
      }
      if (personal.emergencyContact && typeof personal.emergencyContact === 'object') {
        profile.personal.emergencyContact = {
          name: String(personal.emergencyContact.name || '').trim(),
          phone: String(personal.emergencyContact.phone || '').trim(),
          relation: String(personal.emergencyContact.relation || '').trim(),
        };
      }
    }

    if (guardian && typeof guardian === 'object') {
      const allowedGuardian = [
        'fatherName',
        'motherName',
        'guardianName',
        'guardianPhone',
        'emergencyContactNumber',
        'relationship',
      ];
      for (const key of allowedGuardian) {
        if (guardian[key] !== undefined) {
          profile.guardian[key] = String(guardian[key] || '').trim();
        }
      }
    }

    if (professionalLinks && typeof professionalLinks === 'object') {
      const urlKeys = [
        'linkedin',
        'github',
        'leetcode',
        'geeksforgeeks',
        'codechef',
        'hackerrank',
        'portfolio',
        'website',
        'kaggle',
      ];
      assertUrlsValid(professionalLinks, urlKeys);
      for (const key of urlKeys) {
        if (professionalLinks[key] !== undefined) {
          profile.professionalLinks[key] = String(professionalLinks[key] || '').trim();
        }
      }
      if (Array.isArray(professionalLinks.otherLinks)) {
        for (const item of professionalLinks.otherLinks) {
          if (item?.url && !isValidHttpUrl(item.url)) {
            throw new ApiError(400, `Invalid URL in otherLinks: ${item.url}`);
          }
        }
        profile.professionalLinks.otherLinks = professionalLinks.otherLinks
          .filter((item) => item?.label && item?.url)
          .map((item) => ({
            label: String(item.label).trim(),
            url: String(item.url).trim(),
          }));
      }
    }

    if (placement && typeof placement === 'object') {
      const allowedPlacement = [
        'careerObjective',
        'preferredRoles',
        'preferredDomains',
        'preferredLocations',
        'internshipPreference',
        'fullTimePreference',
        'highestQualification',
        'resumeVersion',
      ];
      for (const key of allowedPlacement) {
        if (placement[key] !== undefined) {
          profile.placement[key] = placement[key];
        }
      }
    }

    // Official academic fields are protected and only editable by Admins / Faculty via /:id/academics
    if (academic && typeof academic === 'object' && req.user.role !== 'Student') {
      const studentEditableAcademic = [
        'institutionName',
        'instituteName',
        'facultyName',
        'branch',
        'degree',
        'course',
        'section',
        'rollNumber',
        'batch',
        'academicYear',
        'currentSemester',
        'admissionYear',
        'graduationYear',
      ];
      for (const key of studentEditableAcademic) {
        if (academic[key] !== undefined) {
          profile.academic[key] = academic[key] === '' && (key === 'admissionYear' || key === 'graduationYear')
            ? null
            : academic[key];
        }
      }
    }

    await profile.save();
    const updated = await ensureStudentProfile(req.user._id);
    return sendSuccess(res, {
      message: 'Student profile updated successfully',
      data: sanitizeProfileForViewer(updated, req.user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function listStudents(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (req.user.role === 'Department Admin' || req.user.role === 'Faculty') {
      if (req.user.department) {
        filter['academic.department'] = req.user.department;
      }
    } else if (req.query.department) {
      assertObjectId(req.query.department, 'department ID');
      filter['academic.department'] = req.query.department;
    }

    if (req.query.branch) filter['academic.branch'] = new RegExp(String(req.query.branch).trim(), 'i');
    if (req.query.batch) filter['academic.batch'] = String(req.query.batch).trim();
    if (req.query.semester) filter['academic.currentSemester'] = String(req.query.semester).trim();
    if (req.query.section) filter['academic.section'] = String(req.query.section).trim().toUpperCase();
    if (req.query.eligibilityStatus) {
      filter['placement.eligibilityStatus'] = String(req.query.eligibilityStatus).trim();
    }

    if (req.query.minCgpa !== undefined || req.query.maxCgpa !== undefined) {
      filter['academic.currentCgpa'] = {};
      if (req.query.minCgpa !== undefined && req.query.minCgpa !== '') {
        filter['academic.currentCgpa'].$gte = Number(req.query.minCgpa);
      }
      if (req.query.maxCgpa !== undefined && req.query.maxCgpa !== '') {
        filter['academic.currentCgpa'].$lte = Number(req.query.maxCgpa);
      }
    }

    if (req.query.skill) {
      filter['skills.name'] = new RegExp(String(req.query.skill).trim(), 'i');
    }

    // Ensure every Student user has a profile record initialized when listing
    const studentUsers = await User.find({ role: 'Student' }).select('_id').lean();
    if (studentUsers.length > 0) {
      await Promise.all(studentUsers.map((u) => ensureStudentProfile(u._id)));
    }

    let profiles = await StudentProfile.find(filter)
      .populate('user', 'userCode name email phone avatarUrl role status department')
      .populate('academic.department', 'code name building')
      .sort({ updatedAt: -1 })
      .lean();

    if (req.query.search) {
      const q = String(req.query.search).trim().toLowerCase();
      profiles = profiles.filter((p) => {
        const name = String(p.user?.name || '').toLowerCase();
        const email = String(p.user?.email || '').toLowerCase();
        const enroll = String(p.personal?.enrollmentNumber || '').toLowerCase();
        const branch = String(p.academic?.branch || '').toLowerCase();
        return name.includes(q) || email.includes(q) || enroll.includes(q) || branch.includes(q);
      });
    }

    const total = profiles.length;
    const paged = profiles.slice(skip, skip + limit).map((p) => sanitizeProfileForViewer(p, req.user));

    return sendSuccess(res, {
      message: 'Students fetched successfully',
      data: paged,
      meta: buildPaginationMeta({ page, limit, total }),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getStudentById(req, res, next) {
  try {
    const userId = await resolveTargetStudentUserId(req.params.id);
    const profile = await ensureStudentProfile(userId);
    assertDepartmentAccess(req.user, profile);

    return sendSuccess(res, {
      message: 'Student profile fetched successfully',
      data: sanitizeProfileForViewer(profile, req.user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getStudentAcademics(req, res, next) {
  try {
    const userId = await resolveTargetStudentUserId(req.params.id);
    const profile = await ensureStudentProfile(userId);
    assertDepartmentAccess(req.user, profile);

    return sendSuccess(res, {
      message: 'Student academics fetched successfully',
      data: {
        academic: profile.academic,
        semesters: profile.semesters,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateStudentAcademicsByAdmin(req, res, next) {
  try {
    const userId = await resolveTargetStudentUserId(req.params.id);
    const profile = await ensureStudentProfile(userId);
    assertDepartmentAccess(req.user, profile);

    const { academic, semesters, eligibilityStatus } = req.body || {};
    if (academic && typeof academic === 'object') {
      Object.assign(profile.academic, academic);
    }
    if (Array.isArray(semesters)) {
      profile.semesters = semesters;
    }
    if (eligibilityStatus !== undefined) {
      profile.placement.eligibilityStatus = eligibilityStatus;
    }

    await profile.save();
    const updated = await ensureStudentProfile(userId);
    return sendSuccess(res, {
      message: 'Official academic records updated successfully',
      data: sanitizeProfileForViewer(updated, req.user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getStudentSubjects(req, res, next) {
  try {
    const userId = await resolveTargetStudentUserId(req.params.id);
    const profile = await ensureStudentProfile(userId);
    assertDepartmentAccess(req.user, profile);

    return sendSuccess(res, {
      message: 'Student semester subjects fetched successfully',
      data: profile.semesters || [],
    });
  } catch (err) {
    return next(err);
  }
}

export async function getStudentProjects(req, res, next) {
  try {
    const userId = await resolveTargetStudentUserId(req.params.id);
    const profile = await ensureStudentProfile(userId);
    assertDepartmentAccess(req.user, profile);

    return sendSuccess(res, {
      message: 'Student projects fetched successfully',
      data: profile.projects || [],
    });
  } catch (err) {
    return next(err);
  }
}

// Skills
export async function addMySkill(req, res, next) {
  try {
    const profile = await ensureStudentProfile(req.user._id);
    const name = String(req.body?.name || '').trim();
    if (!name) throw new ApiError(400, 'Skill name is required');

    const exists = profile.skills.some((s) => s.name.toLowerCase() === name.toLowerCase());
    if (exists) throw new ApiError(409, 'Skill already exists in your profile');

    profile.skills.push({
      name,
      category: req.body?.category || 'Other',
      proficiency: req.body?.proficiency || '',
      yearsOfExperience:
        req.body?.yearsOfExperience !== undefined && req.body?.yearsOfExperience !== ''
          ? Number(req.body.yearsOfExperience)
          : null,
    });
    await profile.save();

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Skill added successfully',
      data: profile.skills,
    });
  } catch (err) {
    return next(err);
  }
}

export async function removeMySkill(req, res, next) {
  try {
    const profile = await ensureStudentProfile(req.user._id);
    profile.skills = profile.skills.filter((s) => String(s._id) !== String(req.params.skillId));
    await profile.save();
    return sendSuccess(res, { message: 'Skill removed', data: profile.skills });
  } catch (err) {
    return next(err);
  }
}

// Projects
export async function addMyProject(req, res, next) {
  try {
    const profile = await ensureStudentProfile(req.user._id);
    const body = req.body || {};
    if (!String(body.title || '').trim()) throw new ApiError(400, 'Project title is required');
    assertUrlsValid(body, ['githubUrl', 'liveUrl', 'thumbnailUrl']);

    profile.projects.unshift({
      title: String(body.title).trim(),
      shortDescription: String(body.shortDescription || '').trim(),
      detailedDescription: String(body.detailedDescription || '').trim(),
      category: body.category || 'Web Development',
      technologies: Array.isArray(body.technologies) ? body.technologies : [],
      startDate: body.startDate || null,
      completionDate: body.completionDate || null,
      githubUrl: String(body.githubUrl || '').trim(),
      liveUrl: String(body.liveUrl || '').trim(),
      thumbnailUrl: String(body.thumbnailUrl || '').trim(),
      projectType: body.projectType || 'Individual',
      teamMembers: Array.isArray(body.teamMembers) ? body.teamMembers : [],
      contribution: String(body.contribution || '').trim(),
      status: body.status || 'Completed',
    });
    await profile.save();

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Project added successfully',
      data: profile.projects,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMyProject(req, res, next) {
  try {
    const profile = await ensureStudentProfile(req.user._id);
    const proj = profile.projects.id(req.params.projectId);
    if (!proj) throw new ApiError(404, 'Project not found');

    const body = req.body || {};
    assertUrlsValid(body, ['githubUrl', 'liveUrl', 'thumbnailUrl']);
    Object.assign(proj, {
      ...body,
      startDate: body.startDate === '' ? null : body.startDate ?? proj.startDate,
      completionDate: body.completionDate === '' ? null : body.completionDate ?? proj.completionDate,
    });
    await profile.save();

    return sendSuccess(res, { message: 'Project updated successfully', data: profile.projects });
  } catch (err) {
    return next(err);
  }
}

export async function deleteMyProject(req, res, next) {
  try {
    const profile = await ensureStudentProfile(req.user._id);
    profile.projects = profile.projects.filter(
      (p) => String(p._id) !== String(req.params.projectId)
    );
    await profile.save();
    return sendSuccess(res, { message: 'Project deleted successfully', data: profile.projects });
  } catch (err) {
    return next(err);
  }
}

// Experiences
export async function addMyExperience(req, res, next) {
  try {
    const profile = await ensureStudentProfile(req.user._id);
    const body = req.body || {};
    if (!String(body.organization || '').trim() || !String(body.jobTitle || '').trim()) {
      throw new ApiError(400, 'Organization and job title are required');
    }
    assertUrlsValid(body, ['certificateUrl', 'companyWebsite']);

    profile.experiences.unshift({
      organization: String(body.organization).trim(),
      jobTitle: String(body.jobTitle).trim(),
      employmentType: body.employmentType || 'Internship',
      startDate: body.startDate || null,
      endDate: body.currentlyWorking ? null : body.endDate || null,
      currentlyWorking: Boolean(body.currentlyWorking),
      description: String(body.description || '').trim(),
      technologies: Array.isArray(body.technologies) ? body.technologies : [],
      certificateUrl: String(body.certificateUrl || '').trim(),
      companyWebsite: String(body.companyWebsite || '').trim(),
    });
    await profile.save();

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Experience added successfully',
      data: profile.experiences,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteMyExperience(req, res, next) {
  try {
    const profile = await ensureStudentProfile(req.user._id);
    profile.experiences = profile.experiences.filter(
      (e) => String(e._id) !== String(req.params.expId)
    );
    await profile.save();
    return sendSuccess(res, { message: 'Experience deleted', data: profile.experiences });
  } catch (err) {
    return next(err);
  }
}

// Certifications
export async function addMyCertification(req, res, next) {
  try {
    const profile = await ensureStudentProfile(req.user._id);
    const body = req.body || {};
    if (!String(body.title || '').trim() || !String(body.issuingOrganization || '').trim()) {
      throw new ApiError(400, 'Certificate title and issuing organization are required');
    }
    assertUrlsValid(body, ['verificationUrl', 'attachmentUrl']);

    profile.certifications.unshift({
      title: String(body.title).trim(),
      issuingOrganization: String(body.issuingOrganization).trim(),
      issueDate: body.issueDate || null,
      expiryDate: body.expiryDate || null,
      credentialId: String(body.credentialId || '').trim(),
      verificationUrl: String(body.verificationUrl || '').trim(),
      attachmentUrl: String(body.attachmentUrl || '').trim(),
    });
    await profile.save();

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Certification added successfully',
      data: profile.certifications,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteMyCertification(req, res, next) {
  try {
    const profile = await ensureStudentProfile(req.user._id);
    profile.certifications = profile.certifications.filter(
      (c) => String(c._id) !== String(req.params.certId)
    );
    await profile.save();
    return sendSuccess(res, { message: 'Certification deleted', data: profile.certifications });
  } catch (err) {
    return next(err);
  }
}

// Achievements
export async function addMyAchievement(req, res, next) {
  try {
    const profile = await ensureStudentProfile(req.user._id);
    const body = req.body || {};
    if (!String(body.title || '').trim()) {
      throw new ApiError(400, 'Achievement title is required');
    }
    assertUrlsValid(body, ['supportingUrl']);

    profile.achievements.unshift({
      title: String(body.title).trim(),
      category: body.category || 'Other',
      description: String(body.description || '').trim(),
      issuingOrganization: String(body.issuingOrganization || '').trim(),
      achievementDate: body.achievementDate || null,
      supportingUrl: String(body.supportingUrl || '').trim(),
    });
    await profile.save();

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Achievement added successfully',
      data: profile.achievements,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteMyAchievement(req, res, next) {
  try {
    const profile = await ensureStudentProfile(req.user._id);
    profile.achievements = profile.achievements.filter(
      (a) => String(a._id) !== String(req.params.achId)
    );
    await profile.save();
    return sendSuccess(res, { message: 'Achievement deleted', data: profile.achievements });
  } catch (err) {
    return next(err);
  }
}

// Resume Upload
export async function uploadMyResume(req, res, next) {
  try {
    if (!req.file) {
      throw new ApiError(400, 'Please select a PDF resume file to upload');
    }
    const profile = await ensureStudentProfile(req.user._id);
    const url = await uploadDocumentBuffer(req.file, 'resumes');

    profile.placement.resumeUrl = url;
    profile.placement.resumeFileName = req.file.originalname || 'resume.pdf';
    profile.placement.resumeVersion = String(req.body?.resumeVersion || profile.placement.resumeVersion || 'v1.0');
    profile.placement.resumeUpdatedAt = new Date();
    await profile.save();

    const updated = await ensureStudentProfile(req.user._id);
    return sendSuccess(res, {
      message: 'Resume uploaded successfully',
      data: sanitizeProfileForViewer(updated, req.user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMyPreferences(req, res, next) {
  try {
    const profile = await ensureStudentProfile(req.user._id);
    const { notifications, appearance } = req.body || {};

    if (notifications && typeof notifications === 'object') {
      const keys = [
        'academicAnnouncements',
        'hodAnnouncements',
        'facultyNotifications',
        'placementAnnouncements',
        'examinationReminders',
        'attendanceNotifications',
        'eventNotifications',
      ];
      for (const k of keys) {
        if (notifications[k] !== undefined) {
          profile.preferences.notifications[k] = Boolean(notifications[k]);
        }
      }
      // Urgent campus alerts are mandatory institutional notifications
      profile.preferences.notifications.urgentAlerts = true;
    }

    if (appearance && typeof appearance === 'object') {
      if (['light', 'dark', 'system'].includes(appearance.theme)) {
        profile.preferences.appearance.theme = appearance.theme;
      }
      if (['comfortable', 'compact'].includes(appearance.density)) {
        profile.preferences.appearance.density = appearance.density;
      }
    }

    await profile.save();
    const updated = await ensureStudentProfile(req.user._id);
    return sendSuccess(res, {
      message: 'Preferences saved successfully',
      data: sanitizeProfileForViewer(updated, req.user),
    });
  } catch (err) {
    return next(err);
  }
}

export async function uploadMyProfilePicture(req, res, next) {
  try {
    if (!req.file) {
      throw new ApiError(400, 'Please select an image file to upload');
    }
    const userDoc = await User.findById(req.user._id);
    if (!userDoc) throw new ApiError(404, 'User not found');

    const url = await uploadImageBuffer(req.file, 'avatars');
    userDoc.avatarUrl = url;
    await userDoc.save();

    const updated = await ensureStudentProfile(req.user._id);
    return sendSuccess(res, {
      message: 'Profile picture updated successfully',
      data: sanitizeProfileForViewer(updated, req.user),
    });
  } catch (err) {
    return next(err);
  }
}
