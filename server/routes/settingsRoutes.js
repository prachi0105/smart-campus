import { Router } from 'express';
import {
  getSystemSettings,
  updateSystemSettings,
} from '../controllers/settingsController.js';
import {
  authenticateUser,
  authorizeRoles,
} from '../middleware/authMiddleware.js';
import { ROLES } from '../config/rbac.js';

const router = Router();

router.use(authenticateUser);

router.get('/', getSystemSettings);
router.put('/', authorizeRoles(ROLES.SUPER_ADMIN), updateSystemSettings);

export default router;
