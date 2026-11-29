import { Router } from 'express';
import {
  listAssets,
  getAssetById,
  createAsset,
  updateAsset,
  deleteAsset,
  lookupAssetByCode,
  recordQrScan,
  regenerateQrCode,
} from '../controllers/assetController.js';
import {
  authenticateUser,
  authorizeRoles,
} from '../middleware/authMiddleware.js';
import { ROLES } from '../config/rbac.js';

const router = Router();

router.use(authenticateUser);

router.get('/', listAssets);
router.get('/lookup/:code', lookupAssetByCode);
router.get('/:id', getAssetById);
router.post('/:id/qr-scan', recordQrScan);
router.post(
  '/:id/qr-regenerate',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  regenerateQrCode
);

router.post(
  '/',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  createAsset
);

router.put(
  '/:id',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  updateAsset
);

router.delete(
  '/:id',
  authorizeRoles(ROLES.SUPER_ADMIN, ROLES.DEPARTMENT_ADMIN),
  deleteAsset
);

export default router;
