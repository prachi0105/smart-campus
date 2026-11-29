import { Router } from 'express';
import {
  listMaintenanceTickets,
  getMaintenanceTicketById,
  createMaintenanceTicket,
  updateMaintenanceTicket,
  completeMaintenanceTicket,
  listPreventiveSchedules,
  logPreventiveCheck,
} from '../controllers/maintenanceController.js';
import {
  authenticateUser,
  authorizeRoles,
} from '../middleware/authMiddleware.js';
import { ROLES } from '../config/rbac.js';

const router = Router();

router.use(authenticateUser);

router.get('/', listMaintenanceTickets);
router.get(
  '/preventive',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  listPreventiveSchedules
);
router.post(
  '/preventive/:id/log-check',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  logPreventiveCheck
);
router.get('/:id', getMaintenanceTicketById);

// Faculty, Student, and Admins can log a maintenance ticket
router.post('/', createMaintenanceTicket);

router.put(
  '/:id',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  updateMaintenanceTicket
);

router.post(
  '/:id/complete',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  completeMaintenanceTicket
);

export default router;
