import { Router } from 'express';
import {
  listNotifications,
  getUnreadCount,
  getNotificationById,
  getNotificationRecipients,
  createNotification,
  uploadNotificationAttachment,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearAllNotifications,
} from '../controllers/notificationController.js';
import { authenticateUser, authorizeRoles } from '../middleware/authMiddleware.js';
import { createRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { ROLES } from '../config/rbac.js';
import { documentUpload } from '../services/uploadService.js';

const router = Router();

const sendLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 30,
  message: 'Too many notifications sent. Please wait a moment.',
});

router.use(authenticateUser);

router.get('/', listNotifications);
router.get('/me', listNotifications);
router.get('/unread-count', getUnreadCount);
router.post(
  '/',
  sendLimiter,
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  createNotification
);
router.post(
  '/attachment',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  documentUpload.single('attachment'),
  uploadNotificationAttachment
);
router.patch('/read-all', markAllNotificationsRead);
router.delete('/clear-all', clearAllNotifications);
router.get('/:id', getNotificationById);
router.get(
  '/:id/recipients',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN, ROLES.FACULTY),
  getNotificationRecipients
);
router.patch('/:id/read', markNotificationRead);
router.delete('/:id', deleteNotification);

export default router;
