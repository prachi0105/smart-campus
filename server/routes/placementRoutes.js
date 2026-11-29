import { Router } from 'express';
import {
  createOpportunity,
  listOpportunities,
  listEligibleOpportunitiesForStudent,
  getOpportunityById,
  updateOpportunity,
  updateOpportunityStatus,
  applyToOpportunity,
  getMyApplications,
  uploadApplicationDocument,
  getOpportunityTracking,
  verifyApplication,
  sendPendingReminders,
  exportOpportunityCsv,
  getPlacementAnalytics,
} from '../controllers/placementController.js';
import { authenticateUser, authorizeRoles } from '../middleware/authMiddleware.js';
import { ROLES } from '../config/rbac.js';
import { documentUpload } from '../services/uploadService.js';

const router = Router();

router.use(authenticateUser);

router.get('/eligible', listEligibleOpportunitiesForStudent);
router.get('/my-applications', getMyApplications);
router.get(
  '/analytics',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  getPlacementAnalytics
);

router.get('/', listOpportunities);
router.post(
  '/',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  createOpportunity
);

router.get('/:id', getOpportunityById);
router.put(
  '/:id',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  updateOpportunity
);
router.patch(
  '/:id/status',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  updateOpportunityStatus
);

// Student applications
router.post('/:id/apply', applyToOpportunity);
router.post(
  '/applications/:id/documents',
  documentUpload.single('document'),
  uploadApplicationDocument
);

// Faculty / HOD / Admin tracking & verification
router.get(
  '/:id/applications',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  getOpportunityTracking
);
router.get(
  '/:id/eligible-students',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  getOpportunityTracking
);
router.get(
  '/:id/pending-students',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  getOpportunityTracking
);
router.get(
  '/:id/registration-stats',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  getOpportunityTracking
);
router.post(
  '/:id/remind-pending',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  sendPendingReminders
);
router.get(
  '/:id/export',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  exportOpportunityCsv
);

router.patch(
  '/applications/:id/verify',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  verifyApplication
);
router.patch(
  '/applications/:id/status',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  verifyApplication
);

export default router;
