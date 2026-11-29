import { Router } from 'express';
import {
  listAssignments,
  getAssignmentById,
  createAssignment,
  returnAsset,
  updateAssignment,
} from '../controllers/assignmentController.js';
import {
  authenticateUser,
  authorizeRoles,
} from '../middleware/authMiddleware.js';
import { ROLES } from '../config/rbac.js';

const router = Router();

router.use(authenticateUser);

router.get('/', listAssignments);
router.get('/:id', getAssignmentById);

router.post(
  '/',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  createAssignment
);

router.post(
  '/:id/return',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  returnAsset
);

router.put(
  '/:id',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  updateAssignment
);

export default router;
