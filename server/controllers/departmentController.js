import { Department } from '../models/Department.js';
import { User } from '../models/User.js';
import { Asset } from '../models/Asset.js';
import { ROLES } from '../config/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  assertObjectId,
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
} from '../utils/queryHelpers.js';
import { requireFields } from '../validators/domainValidators.js';

export async function listDepartments(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.search) {
      const regex = new RegExp(escapeRegex(req.query.search), 'i');
      filter.$or = [{ name: regex }, { code: regex }, { building: regex }];
    }

    const isAdmin = req.user.role === ROLES.SUPER_ADMIN || req.user.role === ROLES.DEPARTMENT_ADMIN;
    const hodSelect = isAdmin ? 'name email userCode' : 'name';

    const [departments, total] = await Promise.all([
      Department.find(filter)
        .populate('hod', hodSelect)
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Department.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Departments fetched successfully',
      data: departments,
      meta: buildPaginationMeta({ page, limit, total }),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDepartmentById(req, res, next) {
  try {
    assertObjectId(req.params.id, 'department ID');
    const isAdmin = req.user.role === ROLES.SUPER_ADMIN || req.user.role === ROLES.DEPARTMENT_ADMIN;
    const hodSelect = isAdmin ? 'name email userCode phone' : 'name';

    const dept = await Department.findById(req.params.id)
      .populate('hod', hodSelect)
      .lean();

    if (!dept) {
      throw new ApiError(404, 'Department not found');
    }

    return sendSuccess(res, {
      message: 'Department fetched successfully',
      data: dept,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createDepartment(req, res, next) {
  try {
    requireFields(req.body, ['code', 'name']);
    const code = String(req.body.code).trim().toUpperCase();
    const name = String(req.body.name).trim();

    const existing = await Department.findOne({
      $or: [{ code }, { name: new RegExp(`^${escapeRegex(name)}$`, 'i') }],
    });
    if (existing) {
      throw new ApiError(409, 'Department with this code or name already exists');
    }

    let hodId = null;
    if (req.body.hod) {
      assertObjectId(req.body.hod, 'HOD user ID');
      const hodUser = await User.findById(req.body.hod);
      if (!hodUser) {
        throw new ApiError(400, 'Assigned HOD user does not exist');
      }
      hodId = hodUser._id;
    }

    const dept = await Department.create({
      code,
      name,
      icon: req.body.icon || 'domain',
      hod: hodId,
      building: req.body.building || '',
      floor: req.body.floor || '',
      status: req.body.status || 'Active',
      description: req.body.description || '',
    });

    const populated = await Department.findById(dept._id)
      .populate('hod', 'name email userCode')
      .lean();

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Department created successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateDepartment(req, res, next) {
  try {
    assertObjectId(req.params.id, 'department ID');
    const dept = await Department.findById(req.params.id);
    if (!dept) {
      throw new ApiError(404, 'Department not found');
    }

    // Role check: Dept Admin can only update their own department and cannot alter status or code
    if (req.user.role === ROLES.DEPARTMENT_ADMIN) {
      if (String(req.user.department) !== String(dept._id)) {
        throw new ApiError(403, 'Cannot modify another department');
      }
      if (req.body.code && req.body.code !== dept.code) {
        throw new ApiError(403, 'Department Admins cannot change department code');
      }
      if (req.body.status && req.body.status !== dept.status) {
        throw new ApiError(403, 'Department Admins cannot change department active status');
      }
    }

    if (req.body.name) {
      const name = String(req.body.name).trim();
      const duplicate = await Department.findOne({
        _id: { $ne: dept._id },
        name: new RegExp(`^${escapeRegex(name)}$`, 'i'),
      });
      if (duplicate) {
        throw new ApiError(409, 'Another department with this name already exists');
      }
      dept.name = name;
    }

    if (req.body.code && req.user.role === ROLES.SUPER_ADMIN) {
      const code = String(req.body.code).trim().toUpperCase();
      const duplicate = await Department.findOne({
        _id: { $ne: dept._id },
        code,
      });
      if (duplicate) {
        throw new ApiError(409, 'Another department with this code already exists');
      }
      dept.code = code;
    }

    if (req.body.hod !== undefined) {
      if (req.body.hod === null || req.body.hod === '') {
        dept.hod = null;
      } else {
        assertObjectId(req.body.hod, 'HOD user ID');
        const hodUser = await User.findById(req.body.hod);
        if (!hodUser) {
          throw new ApiError(400, 'Assigned HOD user does not exist');
        }
        dept.hod = hodUser._id;
      }
    }

    if (req.body.icon !== undefined) dept.icon = req.body.icon;
    if (req.body.building !== undefined) dept.building = req.body.building;
    if (req.body.floor !== undefined) dept.floor = req.body.floor;
    if (req.body.description !== undefined) dept.description = req.body.description;
    if (req.body.status !== undefined && req.user.role === ROLES.SUPER_ADMIN) {
      dept.status = req.body.status;
    }

    await dept.save();

    const populated = await Department.findById(dept._id)
      .populate('hod', 'name email userCode')
      .lean();

    return sendSuccess(res, {
      message: 'Department updated successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteDepartment(req, res, next) {
  try {
    assertObjectId(req.params.id, 'department ID');
    const deptId = req.params.id;

    const [dept, userCount, assetCount] = await Promise.all([
      Department.findById(deptId),
      User.countDocuments({ department: deptId }),
      Asset.countDocuments({ department: deptId }),
    ]);

    if (!dept) {
      throw new ApiError(404, 'Department not found');
    }

    if (userCount > 0 || assetCount > 0) {
      throw new ApiError(
        400,
        `Cannot delete department: ${userCount} users and ${assetCount} assets are currently associated with it. Reassign them first or mark department Inactive.`
      );
    }

    await Department.findByIdAndDelete(deptId);

    return sendSuccess(res, {
      message: 'Department deleted successfully',
      data: { id: deptId },
    });
  } catch (err) {
    return next(err);
  }
}
