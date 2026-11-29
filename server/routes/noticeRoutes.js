import { Router } from 'express';
import {
  listNotices,
  getNoticeById,
  getNoticeDeliveryStats,
  createNotice,
  updateNotice,
  deleteNotice,
} from '../controllers/noticeController.js';
import {
  authenticateUser,
  authorizeRoles,
} from '../middleware/authMiddleware.js';
import { ROLES } from '../config/rbac.js';

const router = Router();

router.use(authenticateUser);

router.get('/', listNotices);
router.get('/:id', getNoticeById);
router.get(
  '/:id/stats',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  getNoticeDeliveryStats
);

// Faculty role is allowed into route only if they are a Department HOD (strictly verified in controller)
router.post(
  '/',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  createNotice
);

router.put(
  '/:id',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  updateNotice
);

router.delete(
  '/:id',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  deleteNotice
);

export default router;
