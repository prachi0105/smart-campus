import { User, USER_ROLES, USER_STATUSES } from '../models/User.js';
import { Department } from '../models/Department.js';
import { Assignment } from '../models/Assignment.js';
import { ROLES } from '../config/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  assertObjectId,
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
} from '../utils/queryHelpers.js';
import { validatePasswordStrength } from '../utils/authValidation.js';
import { requireFields } from '../validators/domainValidators.js';

export async function listUsers(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    // Scope check: Super Admin sees all; Dept Admin sees only their department
    if (req.user.role === ROLES.DEPARTMENT_ADMIN) {
      if (!req.user.department) {
        throw new ApiError(403, 'Department Admin is not assigned to a department');
      }
      filter.department = req.user.department;
    } else if (req.user.role !== ROLES.SUPER_ADMIN) {
      // Faculty/Student only see their own profile via /me or query by ID
      filter._id = req.user._id;
    } else if (req.query.department) {
      assertObjectId(req.query.department, 'department');
      filter.department = req.query.department;
    }

    if (req.query.role) {
      filter.role = req.query.role;
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.search) {
      const regex = new RegExp(escapeRegex(req.query.search), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { userCode: regex }];
    }

    const [users, total] = await Promise.all([
      User.find(filter)
        .select('-passwordHash')
        .populate('department', 'code name building')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Users fetched successfully',
      data: users,
      meta: buildPaginationMeta({ page, limit, total }),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getUserById(req, res, next) {
  try {
    assertObjectId(req.params.id, 'user ID');
    const targetUserId = req.params.id;

    // Permissions: Super Admin (all), Dept Admin (same dept), Self
    const user = await User.findById(targetUserId)
      .select('-passwordHash')
      .populate('department', 'code name building')
      .lean();

    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    if (req.user.role !== ROLES.SUPER_ADMIN && String(req.user._id) !== String(user._id)) {
      if (req.user.role === ROLES.DEPARTMENT_ADMIN) {
        if (!req.user.department || String(req.user.department) !== String(user.department?._id || user.department)) {
          throw new ApiError(403, 'Cannot access users from another department');
        }
      } else {
        throw new ApiError(403, 'Permission denied');
      }
    }

    return sendSuccess(res, {
      message: 'User fetched successfully',
      data: user,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    requireFields(req.body, ['name', 'email', 'password', 'role']);
    const email = String(req.body.email).trim().toLowerCase();
    const role = req.body.role;

    if (!USER_ROLES.includes(role)) {
      throw new ApiError(400, `Invalid role. Allowed roles: ${USER_ROLES.join(', ')}`);
    }

    // Role restrictions: Dept Admin cannot create Super Admin or Dept Admin
    let departmentId = null;
    if (req.user.role === ROLES.DEPARTMENT_ADMIN) {
      if (role === ROLES.SUPER_ADMIN || role === ROLES.DEPARTMENT_ADMIN) {
        throw new ApiError(403, 'Department Admins can only provision Faculty or Student accounts');
      }
      departmentId = req.user.department;
    } else if (req.user.role === ROLES.SUPER_ADMIN) {
      if (req.body.department) {
        assertObjectId(req.body.department, 'department');
        const dept = await Department.findById(req.body.department);
        if (!dept) throw new ApiError(400, 'Referenced department does not exist');
        departmentId = dept._id;
      }
    } else {
      throw new ApiError(403, 'Unauthorized to create users');
    }

    const pwErrors = validatePasswordStrength(req.body.password);
    if (pwErrors.length > 0) {
      throw new ApiError(400, 'Password validation failed', pwErrors.map((m) => ({ field: 'password', message: m })));
    }

    const existing = await User.findOne({ email });
    if (existing) {
      throw new ApiError(409, 'A user with this email already exists');
    }

    const user = await User.create({
      userCode: req.body.userCode ? String(req.body.userCode).trim().toUpperCase() : undefined,
      name: String(req.body.name).trim(),
      email,
      passwordHash: req.body.password,
      role,
      department: departmentId,
      phone: req.body.phone || '',
      avatarUrl: req.body.avatarUrl || '',
      status: req.body.status || 'Active',
    });

    const populated = await User.findById(user._id)
      .select('-passwordHash')
      .populate('department', 'code name building')
      .lean();

    return sendSuccess(res, {
      statusCode: 201,
      message: 'User created successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateUser(req, res, next) {
  try {
    assertObjectId(req.params.id, 'user ID');
    const user = await User.findById(req.params.id);
    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    // Role verification
    if (req.user.role !== ROLES.SUPER_ADMIN && String(req.user._id) !== String(user._id)) {
      if (req.user.role === ROLES.DEPARTMENT_ADMIN) {
        if (!req.user.department || String(req.user.department) !== String(user.department)) {
          throw new ApiError(403, 'Cannot edit users outside your department');
        }
        if (user.role === ROLES.SUPER_ADMIN || (user.role === ROLES.DEPARTMENT_ADMIN && String(user._id) !== String(req.user._id))) {
          throw new ApiError(403, 'Cannot edit an administrator account');
        }
      } else {
        throw new ApiError(403, 'Permission denied');
      }
    }

    // Privilege escalation prevention
    if (req.body.role && req.body.role !== user.role) {
      if (req.user.role !== ROLES.SUPER_ADMIN) {
        throw new ApiError(403, 'Only Super Admin can change user roles');
      }
      user.role = req.body.role;
    }

    if (req.body.department !== undefined && req.user.role === ROLES.SUPER_ADMIN) {
      if (req.body.department === null || req.body.department === '') {
        user.department = null;
      } else {
        assertObjectId(req.body.department, 'department');
        const dept = await Department.findById(req.body.department);
        if (!dept) throw new ApiError(400, 'Department does not exist');
        user.department = dept._id;
      }
    }

    if (req.body.email && req.body.email.toLowerCase() !== user.email) {
      const email = req.body.email.toLowerCase().trim();
      const duplicate = await User.findOne({ _id: { $ne: user._id }, email });
      if (duplicate) {
        throw new ApiError(409, 'Email address is already in use');
      }
      user.email = email;
    }

    if (req.body.password) {
      const pwErrors = validatePasswordStrength(req.body.password);
      if (pwErrors.length > 0) {
        throw new ApiError(400, 'Password validation failed', pwErrors.map((m) => ({ field: 'password', message: m })));
      }
      user.passwordHash = req.body.password; // pre-save hook will hash it
    }

    if (req.body.name) user.name = String(req.body.name).trim();
    if (req.body.userCode) user.userCode = String(req.body.userCode).trim().toUpperCase();
    if (req.body.phone !== undefined) user.phone = req.body.phone;
    if (req.body.avatarUrl !== undefined) user.avatarUrl = req.body.avatarUrl;
    if (req.body.status && USER_STATUSES.includes(req.body.status)) {
      if (req.user.role === ROLES.SUPER_ADMIN || req.user.role === ROLES.DEPARTMENT_ADMIN) {
        user.status = req.body.status;
      }
    }

    await user.save();

    const populated = await User.findById(user._id)
      .select('-passwordHash')
      .populate('department', 'code name building')
      .lean();

    return sendSuccess(res, {
      message: 'User updated successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteUser(req, res, next) {
  try {
    assertObjectId(req.params.id, 'user ID');
    const targetUserId = req.params.id;

    if (String(req.user._id) === String(targetUserId)) {
      throw new ApiError(400, 'You cannot delete your own account');
    }

    const user = await User.findById(targetUserId);
    if (!user) {
      throw new ApiError(404, 'User not found');
    }

    if (req.user.role === ROLES.DEPARTMENT_ADMIN) {
      if (!req.user.department || String(req.user.department) !== String(user.department)) {
        throw new ApiError(403, 'Cannot delete users outside your department');
      }
      if (user.role === ROLES.SUPER_ADMIN || user.role === ROLES.DEPARTMENT_ADMIN) {
        throw new ApiError(403, 'Department Admin cannot delete admin accounts');
      }
    }

    // Safe deletion rule: check active assignments
    const activeAssignments = await Assignment.countDocuments({
      assignedToUser: targetUserId,
      status: { $in: ['Active', 'Pending', 'Overdue'] },
    });
    if (activeAssignments > 0) {
      throw new ApiError(
        400,
        `Cannot delete user: user currently holds ${activeAssignments} active or pending asset assignment(s). Return assets first.`
      );
    }

    await User.findByIdAndDelete(targetUserId);

    return sendSuccess(res, {
      message: 'User deleted successfully',
      data: { id: targetUserId },
    });
  } catch (err) {
    return next(err);
  }
}
