import { Router } from 'express';
import {
  listDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  deleteDepartment,
} from '../controllers/departmentController.js';
import {
  authenticateUser,
  authorizeRoles,
} from '../middleware/authMiddleware.js';
import { ROLES } from '../config/rbac.js';

const router = Router();

router.use(authenticateUser);

router.get('/', listDepartments);
router.get('/:id', getDepartmentById);

router.post('/', authorizeRoles(ROLES.SUPER_ADMIN), createDepartment);
router.put(
  '/:id',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  updateDepartment
);
router.delete('/:id', authorizeRoles(ROLES.SUPER_ADMIN), deleteDepartment);

export default router;
