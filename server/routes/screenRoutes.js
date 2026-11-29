import { Router } from 'express';
import {
  listDisplayScreens,
  getDisplayScreenById,
  createDisplayScreen,
  updateDisplayScreen,
  updateScreenPlaylist,
  deleteDisplayScreen,
} from '../controllers/screenController.js';
import {
  authenticateUser,
  authorizeRoles,
} from '../middleware/authMiddleware.js';
import { ROLES } from '../config/rbac.js';

const router = Router();

router.use(authenticateUser);

router.get('/', listDisplayScreens);
router.get('/:id', getDisplayScreenById);

router.post(
  '/',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  createDisplayScreen
);

router.put(
  '/:id',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  updateDisplayScreen
);

router.put(
  '/:id/playlist',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  updateScreenPlaylist
);

router.delete(
  '/:id',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  deleteDisplayScreen
);

export default router;
