import { Router } from 'express';
import {
  getMyStudentProfile,
  updateMyStudentProfile,
  listStudents,
  getStudentById,
  getStudentAcademics,
  updateStudentAcademicsByAdmin,
  getStudentSubjects,
  getStudentProjects,
  addMySkill,
  removeMySkill,
  addMyProject,
  updateMyProject,
  deleteMyProject,
  addMyExperience,
  deleteMyExperience,
  addMyCertification,
  deleteMyCertification,
  addMyAchievement,
  deleteMyAchievement,
  uploadMyResume,
  updateMyPreferences,
  uploadMyProfilePicture,
} from '../controllers/studentController.js';
import { authenticateUser, authorizeRoles } from '../middleware/authMiddleware.js';
import { ROLES } from '../config/rbac.js';
import { documentUpload, imageUpload } from '../services/uploadService.js';

const router = Router();

router.use(authenticateUser);

// Self-service student endpoints
router.get('/me', getMyStudentProfile);
router.put('/me', updateMyStudentProfile);
router.patch('/me/preferences', updateMyPreferences);
router.post('/me/profile-picture', imageUpload.single('avatar'), uploadMyProfilePicture);

router.post('/me/skills', addMySkill);
router.delete('/me/skills/:skillId', removeMySkill);

router.post('/me/projects', addMyProject);
router.put('/me/projects/:projectId', updateMyProject);
router.delete('/me/projects/:projectId', deleteMyProject);

router.post('/me/experiences', addMyExperience);
router.delete('/me/experiences/:expId', deleteMyExperience);

router.post('/me/certifications', addMyCertification);
router.delete('/me/certifications/:certId', deleteMyCertification);

router.post('/me/achievements', addMyAchievement);
router.delete('/me/achievements/:achId', deleteMyAchievement);

router.post('/me/resume', documentUpload.single('resume'), uploadMyResume);

// Directory & Authorized Access
router.get(
  '/',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  listStudents
);

router.get('/:id', getStudentById);
router.get('/:id/academics', getStudentAcademics);
router.put(
  '/:id/academics',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  updateStudentAcademicsByAdmin
);
router.get('/:id/subjects', getStudentSubjects);
router.get('/:id/projects', getStudentProjects);

export default router;
