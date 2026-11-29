import { Asset, ASSET_CATEGORIES, ASSET_STATUSES, ASSET_CONDITIONS } from '../models/Asset.js';
import { Department } from '../models/Department.js';
import { Assignment } from '../models/Assignment.js';
import { MaintenanceTicket } from '../models/MaintenanceTicket.js';
import { ROLES } from '../config/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  assertObjectId,
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
  resolveScopedDepartment,
  assertDepartmentAccess,
} from '../utils/queryHelpers.js';
import { validateAssetPayload } from '../validators/domainValidators.js';
import { recordAssetHistory } from '../services/auditService.js';

export async function listAssets(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    // Department filtering & RBAC scoping
    if (req.user.role === ROLES.SUPER_ADMIN) {
      if (req.query.department) {
        assertObjectId(req.query.department, 'department');
        filter.department = req.query.department;
      }
    } else {
      // Dept Admin, Faculty, and Student are scoped to their department
      if (!req.user.department) {
        throw new ApiError(403, 'User is not assigned to a department');
      }
      filter.department = req.user.department;
    }

    if (req.query.category) {
      filter.category = req.query.category;
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.condition) {
      filter.condition = req.query.condition;
    }
    if (req.query.building) {
      filter['location.building'] = new RegExp(escapeRegex(req.query.building), 'i');
    }
    if (req.query.room) {
      filter['location.room'] = new RegExp(escapeRegex(req.query.room), 'i');
    }

    if (req.query.search) {
      const regex = new RegExp(escapeRegex(req.query.search), 'i');
      filter.$or = [
        { name: regex },
        { assetCode: regex },
        { brand: regex },
        { model: regex },
        { serialNumber: regex },
      ];
    }

    const [assets, total] = await Promise.all([
      Asset.find(filter)
        .populate('department', 'code name building')
        .populate('createdBy', 'name email role')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Asset.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Assets fetched successfully',
      data: assets,
      meta: buildPaginationMeta({ page, limit, total }),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAssetById(req, res, next) {
  try {
    assertObjectId(req.params.id, 'asset ID');
    const asset = await Asset.findById(req.params.id)
      .populate('department', 'code name building')
      .populate('createdBy', 'name email role')
      .lean();

    if (!asset) {
      throw new ApiError(404, 'Asset not found');
    }

    assertDepartmentAccess(req, asset.department?._id || asset.department);

    return sendSuccess(res, {
      message: 'Asset fetched successfully',
      data: asset,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createAsset(req, res, next) {
  try {
    validateAssetPayload(req.body, { isUpdate: false });
    const assetCode = String(req.body.assetCode).trim().toUpperCase();

    const existingCode = await Asset.findOne({ assetCode });
    if (existingCode) {
      throw new ApiError(409, `Asset with code '${assetCode}' already exists`);
    }

    if (req.body.serialNumber) {
      const existingSerial = await Asset.findOne({ serialNumber: String(req.body.serialNumber).trim() });
      if (existingSerial) {
        throw new ApiError(409, 'Asset with this serial number already exists');
      }
    }

    // Determine target department
    const departmentId = resolveScopedDepartment(req, req.body.department);
    const deptExists = await Department.findById(departmentId);
    if (!deptExists) {
      throw new ApiError(400, 'Assigned department does not exist');
    }

    const asset = await Asset.create({
      assetCode,
      name: String(req.body.name).trim(),
      category: req.body.category,
      brand: req.body.brand || '',
      model: req.body.model || '',
      serialNumber: req.body.serialNumber ? String(req.body.serialNumber).trim() : undefined,
      department: departmentId,
      location: {
        building: String(req.body.location.building).trim(),
        floor: req.body.location.floor ? String(req.body.location.floor).trim() : '',
        room: String(req.body.location.room).trim(),
      },
      status: req.body.status || 'Available',
      condition: req.body.condition || 'Good',
      purchaseDate:
        req.body.purchaseDate && !Number.isNaN(new Date(req.body.purchaseDate).getTime())
          ? new Date(req.body.purchaseDate)
          : null,
      purchaseCost: req.body.purchaseCost ? Number(req.body.purchaseCost) : 0,
      warrantyExpiry:
        req.body.warrantyExpiry && !Number.isNaN(new Date(req.body.warrantyExpiry).getTime())
          ? new Date(req.body.warrantyExpiry)
          : null,
      qrCodeData: req.body.qrCodeData || assetCode,
      imageUrl: req.body.imageUrl || '',
      description: req.body.description || '',
      createdBy: req.user._id,
    });

    // Audit log
    await recordAssetHistory({
      asset: asset._id,
      department: departmentId,
      actor: req.user._id,
      action: 'Asset Created',
      description: `Asset ${asset.name} (${asset.assetCode}) registered into inventory`,
      newValue: `${asset.status} (${asset.location.building} ${asset.location.room})`,
      relatedEntityType: 'Asset',
      relatedEntityId: asset._id,
    });

    const populated = await Asset.findById(asset._id)
      .populate('department', 'code name building')
      .populate('createdBy', 'name email role')
      .lean();

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Asset created successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateAsset(req, res, next) {
  try {
    assertObjectId(req.params.id, 'asset ID');
    const asset = await Asset.findById(req.params.id);
    if (!asset) {
      throw new ApiError(404, 'Asset not found');
    }

    assertDepartmentAccess(req, asset.department);

    if (req.body.assetCode && req.body.assetCode !== asset.assetCode) {
      const newCode = String(req.body.assetCode).trim().toUpperCase();
      const duplicate = await Asset.findOne({ _id: { $ne: asset._id }, assetCode: newCode });
      if (duplicate) {
        throw new ApiError(409, `Asset code '${newCode}' is already in use`);
      }
      asset.assetCode = newCode;
    }

    if (req.body.serialNumber && req.body.serialNumber !== asset.serialNumber) {
      const serial = String(req.body.serialNumber).trim();
      const duplicate = await Asset.findOne({ _id: { $ne: asset._id }, serialNumber: serial });
      if (duplicate) {
        throw new ApiError(409, 'Serial number is already in use');
      }
      asset.serialNumber = serial;
    }

    // Only Super Admin can transfer asset across departments directly
    if (req.body.department && String(req.body.department) !== String(asset.department)) {
      if (req.user.role !== ROLES.SUPER_ADMIN) {
        throw new ApiError(403, 'Only Super Admin can transfer assets to another department directly');
      }
      assertObjectId(req.body.department, 'new department ID');
      const deptExists = await Department.findById(req.body.department);
      if (!deptExists) throw new ApiError(400, 'Target department does not exist');
      
      const prevDept = asset.department;
      asset.department = deptExists._id;

      await recordAssetHistory({
        asset: asset._id,
        department: asset.department,
        actor: req.user._id,
        action: 'Asset Transferred',
        description: `Asset transferred from Department ${prevDept} to ${deptExists.code}`,
        previousValue: String(prevDept),
        newValue: String(deptExists._id),
      });
    }

    const prevSummary = `${asset.name} - ${asset.status} - ${asset.condition}`;

    if (req.body.name) asset.name = String(req.body.name).trim();
    if (req.body.category && ASSET_CATEGORIES.includes(req.body.category)) asset.category = req.body.category;
    if (req.body.brand !== undefined) asset.brand = req.body.brand;
    if (req.body.model !== undefined) asset.model = req.body.model;
    if (req.body.condition && ASSET_CONDITIONS.includes(req.body.condition)) asset.condition = req.body.condition;
    if (req.body.status && ASSET_STATUSES.includes(req.body.status)) asset.status = req.body.status;
    if (req.body.purchaseDate !== undefined) asset.purchaseDate = req.body.purchaseDate ? new Date(req.body.purchaseDate) : null;
    if (req.body.purchaseCost !== undefined) asset.purchaseCost = Number(req.body.purchaseCost);
    if (req.body.warrantyExpiry !== undefined) asset.warrantyExpiry = req.body.warrantyExpiry ? new Date(req.body.warrantyExpiry) : null;
    if (req.body.imageUrl !== undefined) asset.imageUrl = req.body.imageUrl;
    if (req.body.description !== undefined) asset.description = req.body.description;
    if (req.body.qrCodeData !== undefined) asset.qrCodeData = req.body.qrCodeData;

    if (req.body.location) {
      if (req.body.location.building) asset.location.building = String(req.body.location.building).trim();
      if (req.body.location.floor !== undefined) asset.location.floor = String(req.body.location.floor).trim();
      if (req.body.location.room) asset.location.room = String(req.body.location.room).trim();
    }

    await asset.save();

    const newSummary = `${asset.name} - ${asset.status} - ${asset.condition}`;
    if (prevSummary !== newSummary) {
      await recordAssetHistory({
        asset: asset._id,
        department: asset.department,
        actor: req.user._id,
        action: 'Asset Updated',
        description: 'Asset details updated',
        previousValue: prevSummary,
        newValue: newSummary,
      });
    }

    const populated = await Asset.findById(asset._id)
      .populate('department', 'code name building')
      .populate('createdBy', 'name email role')
      .lean();

    return sendSuccess(res, {
      message: 'Asset updated successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteAsset(req, res, next) {
  try {
    assertObjectId(req.params.id, 'asset ID');
    const asset = await Asset.findById(req.params.id);
    if (!asset) {
      throw new ApiError(404, 'Asset not found');
    }

    assertDepartmentAccess(req, asset.department);

    // Safe deletion checks
    const activeAssignment = await Assignment.findOne({
      asset: asset._id,
      status: { $in: ['Active', 'Pending', 'Overdue'] },
    });
    if (activeAssignment) {
      throw new ApiError(
        400,
        `Cannot delete asset: currently assigned in assignment #${activeAssignment.assignmentCode || activeAssignment._id}. Return asset first.`
      );
    }

    const openMaintenance = await MaintenanceTicket.findOne({
      asset: asset._id,
      status: { $in: ['Pending', 'Approved', 'In Progress'] },
    });
    if (openMaintenance) {
      throw new ApiError(
        400,
        `Cannot delete asset: has open maintenance ticket #${openMaintenance.ticketCode || openMaintenance._id}. Complete or reject ticket first.`
      );
    }

    await recordAssetHistory({
      asset: asset._id,
      department: asset.department,
      actor: req.user._id,
      action: 'Asset Retired',
      description: `Asset ${asset.name} (${asset.assetCode}) was removed from inventory`,
      previousValue: asset.status,
      newValue: 'Deleted',
    });

    await Asset.findByIdAndDelete(asset._id);

    return sendSuccess(res, {
      message: 'Asset deleted successfully',
      data: { id: asset._id },
    });
  } catch (err) {
    return next(err);
  }
}

export async function lookupAssetByCode(req, res, next) {
  try {
    const code = String(req.params.code || '').trim();
    if (!code) {
      throw new ApiError(400, 'Asset code or ID is required');
    }

    const query = /^[a-f\d]{24}$/i.test(code)
      ? { _id: code }
      : { assetCode: code.toUpperCase() };

    const asset = await Asset.findOne(query)
      .populate('department', 'code name building')
      .populate('createdBy', 'name email role')
      .lean();

    if (!asset) {
      throw new ApiError(404, `Asset "${code}" was not found or has been deleted`);
    }

    assertDepartmentAccess(req, asset.department?._id || asset.department);

    return sendSuccess(res, {
      message: 'Asset resolved successfully',
      data: asset,
    });
  } catch (err) {
    return next(err);
  }
}

export async function recordQrScan(req, res, next) {
  try {
    const rawId = String(req.params.id || '').trim();
    const query = /^[a-f\d]{24}$/i.test(rawId)
      ? { _id: rawId }
      : { assetCode: rawId.toUpperCase() };

    const asset = await Asset.findOne(query);
    if (!asset) {
      throw new ApiError(404, `Asset "${rawId}" was not found or has been deleted`);
    }

    assertDepartmentAccess(req, asset.department);

    const prevScanned = asset.lastScannedAt
      ? new Date(asset.lastScannedAt).toISOString().slice(0, 10)
      : 'Never';
    asset.lastScannedAt = new Date();
    await asset.save();

    const sourceLabel = String(req.body?.source || 'QR Scan').trim();
    const locationText = `${asset.location?.building || ''} ${asset.location?.room || ''}`.trim();

    await recordAssetHistory({
      asset: asset._id,
      department: asset.department,
      actor: req.user._id,
      action: 'QR Scanned',
      description: `${sourceLabel} verified at ${locationText || 'Campus'}.`,
      previousValue: prevScanned,
      newValue: `Verified (${locationText || asset.status})`,
      relatedEntityType: 'Asset',
      relatedEntityId: asset._id,
    });

    const populated = await Asset.findById(asset._id)
      .populate('department', 'code name building')
      .lean();

    return sendSuccess(res, {
      message: 'QR scan verified and logged',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function regenerateQrCode(req, res, next) {
  try {
    assertObjectId(req.params.id, 'asset ID');
    const asset = await Asset.findById(req.params.id);
    if (!asset) {
      throw new ApiError(404, 'Asset not found');
    }

    assertDepartmentAccess(req, asset.department);

    const prevVer = asset.qrVersion || 1;
    const nextVer = prevVer + 1;
    asset.qrVersion = nextVer;
    asset.qrCodeData = JSON.stringify({
      type: 'SMART_CAMPUS_ASSET',
      assetId: asset.assetCode,
      serial: asset.serialNumber || '',
      v: nextVer,
    });
    await asset.save();

    await recordAssetHistory({
      asset: asset._id,
      department: asset.department,
      actor: req.user._id,
      action: 'QR Generated',
      description: `QR label regenerated (v${nextVer}) for ${asset.assetCode}.`,
      previousValue: `v${prevVer}`,
      newValue: `v${nextVer}`,
      relatedEntityType: 'Asset',
      relatedEntityId: asset._id,
    });

    const populated = await Asset.findById(asset._id)
      .populate('department', 'code name building')
      .lean();

    return sendSuccess(res, {
      message: `QR code regenerated (v${nextVer})`,
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}
