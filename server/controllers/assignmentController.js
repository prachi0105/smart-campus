import { Assignment, ASSIGNMENT_TYPES, ASSIGNMENT_STATUSES } from '../models/Assignment.js';
import { Asset } from '../models/Asset.js';
import { User } from '../models/User.js';
import { ROLES } from '../config/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  assertObjectId,
  buildPaginationMeta,
  parsePagination,
  resolveScopedDepartment,
  assertDepartmentAccess,
} from '../utils/queryHelpers.js';
import { validateAssignmentPayload } from '../validators/domainValidators.js';
import { recordAssetHistory, dispatchNotification } from '../services/auditService.js';
import { runInTransaction } from '../utils/transaction.js';

export async function listAssignments(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    // RBAC Scoping
    if (req.user.role === ROLES.SUPER_ADMIN) {
      if (req.query.department) {
        assertObjectId(req.query.department, 'department');
        filter.department = req.query.department;
      }
    } else if (req.user.role === ROLES.DEPARTMENT_ADMIN) {
      filter.department = req.user.department;
    } else {
      // Faculty & Student only see their own assignments
      filter.assignedToUser = req.user._id;
    }

    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.asset) {
      assertObjectId(req.query.asset, 'asset');
      filter.asset = req.query.asset;
    }
    if (req.query.user) {
      assertObjectId(req.query.user, 'user');
      filter.assignedToUser = req.query.user;
    }

    const [assignments, total] = await Promise.all([
      Assignment.find(filter)
        .populate('asset', 'assetCode name category status location')
        .populate('assignedToUser', 'name email userCode role')
        .populate('issuedBy', 'name email role')
        .populate('department', 'code name')
        .sort({ issueDate: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Assignment.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Assignments fetched successfully',
      data: assignments,
      meta: buildPaginationMeta({ page, limit, total }),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAssignmentById(req, res, next) {
  try {
    assertObjectId(req.params.id, 'assignment ID');
    const assignment = await Assignment.findById(req.params.id)
      .populate('asset', 'assetCode name category status location brand model')
      .populate('assignedToUser', 'name email userCode role phone')
      .populate('issuedBy', 'name email role')
      .populate('department', 'code name')
      .lean();

    if (!assignment) {
      throw new ApiError(404, 'Assignment not found');
    }

    // Role verification
    if (req.user.role !== ROLES.SUPER_ADMIN) {
      if (req.user.role === ROLES.DEPARTMENT_ADMIN) {
        assertDepartmentAccess(req, assignment.department?._id || assignment.department);
      } else if (String(assignment.assignedToUser?._id) !== String(req.user._id)) {
        throw new ApiError(403, 'Permission denied');
      }
    }

    return sendSuccess(res, {
      message: 'Assignment fetched successfully',
      data: assignment,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createAssignment(req, res, next) {
  try {
    validateAssignmentPayload(req.body);
    const assetId = req.body.asset;
    const assignedUserId = req.body.assignedToUser || null;
    const assignType = req.body.assignType || 'Faculty';

    // 1. Validate Asset
    const asset = await Asset.findById(assetId);
    if (!asset) {
      throw new ApiError(404, 'Referenced asset not found');
    }

    // Department authorization check
    assertDepartmentAccess(req, asset.department);

    if (asset.status === 'Under Maintenance') {
      throw new ApiError(400, 'Cannot assign an asset that is currently Under Maintenance');
    }
    if (asset.status === 'Damaged') {
      throw new ApiError(400, 'Cannot assign an asset that is Damaged');
    }

    // 2. Prevent duplicate active assignments
    const existingActive = await Assignment.findOne({
      asset: assetId,
      status: { $in: ['Active', 'Pending', 'Overdue'] },
    });
    if (existingActive) {
      throw new ApiError(
        409,
        `Asset is already assigned in active assignment #${existingActive.assignmentCode || existingActive._id}`
      );
    }

    // 3. Validate User recipient if not department assignment
    let targetUser = null;
    if (assignType !== 'Department') {
      targetUser = await User.findById(assignedUserId);
      if (!targetUser) {
        throw new ApiError(404, 'Assigned recipient user not found');
      }
      if (targetUser.status !== 'Active') {
        throw new ApiError(400, 'Cannot assign an asset to an Inactive or Pending user');
      }
      // Non-super-admins cannot assign across departments
      if (req.user.role !== ROLES.SUPER_ADMIN && String(targetUser.department) !== String(asset.department)) {
        throw new ApiError(403, 'Recipient user does not belong to the asset department');
      }
    }

    const departmentId = asset.department;
    const issueDate = req.body.issueDate ? new Date(req.body.issueDate) : new Date();
    const expectedReturnDate = req.body.expectedReturnDate ? new Date(req.body.expectedReturnDate) : null;

    const { result: createdAssignment } = await runInTransaction(async (session) => {
      const assignmentDoc = {
        assignmentCode: req.body.assignmentCode ? String(req.body.assignmentCode).trim().toUpperCase() : undefined,
        asset: asset._id,
        assignedToUser: targetUser ? targetUser._id : null,
        department: departmentId,
        assignType,
        issuedBy: req.user._id,
        issueDate,
        expectedReturnDate,
        status: req.body.status || 'Active',
        purpose: req.body.purpose || '',
        notes: req.body.notes || '',
      };

      const [newAssignment] = session
        ? await Assignment.create([assignmentDoc], { session })
        : [await Assignment.create(assignmentDoc)];

      // Mark asset as Assigned
      asset.status = 'Assigned';
      if (session) {
        await asset.save({ session });
      } else {
        await asset.save();
      }

      await recordAssetHistory(
        {
          asset: asset._id,
          department: departmentId,
          actor: req.user._id,
          action: 'Asset Assigned',
          description: `Assigned to ${targetUser ? targetUser.name : 'Department'} for: ${req.body.purpose || 'Campus usage'}`,
          previousValue: 'Available',
          newValue: `Assigned (${targetUser ? targetUser.name : 'Department'})`,
          relatedEntityType: 'Assignment',
          relatedEntityId: newAssignment._id,
        },
        session
      );

      if (targetUser) {
        await dispatchNotification(
          {
            title: `Asset Assigned: ${asset.name}`,
            message: `You have been allocated ${asset.name} (${asset.assetCode}) by ${req.user.name}.`,
            category: 'Assignment Alerts',
            priority: 'Medium',
            recipientUser: targetUser._id,
            relatedEntityType: 'Assignment',
            relatedEntityId: newAssignment._id,
            relatedRoute: '/assignments',
          },
          session
        );
      }

      return newAssignment;
    });

    const populated = await Assignment.findById(createdAssignment._id)
      .populate('asset', 'assetCode name category status location')
      .populate('assignedToUser', 'name email userCode role')
      .populate('issuedBy', 'name email role')
      .populate('department', 'code name')
      .lean();

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Asset assigned successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function returnAsset(req, res, next) {
  try {
    assertObjectId(req.params.id, 'assignment ID');
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      throw new ApiError(404, 'Assignment not found');
    }

    assertDepartmentAccess(req, assignment.department);

    if (assignment.status === 'Returned') {
      throw new ApiError(400, 'This assignment has already been marked Returned');
    }

    const asset = await Asset.findById(assignment.asset);
    if (!asset) {
      throw new ApiError(404, 'Referenced asset not found');
    }

    const returnDate = req.body.returnDate ? new Date(req.body.returnDate) : new Date();

    const { result: updatedAssignment } = await runInTransaction(async (session) => {
      assignment.status = 'Returned';
      assignment.returnDate = returnDate;
      if (req.body.notes) {
        assignment.notes = `${assignment.notes ? assignment.notes + '\n' : ''}[Return note: ${req.body.notes}]`;
      }

      if (session) {
        await assignment.save({ session });
      } else {
        await assignment.save();
      }

      // Restore asset status to Available unless it is damaged or in maintenance
      if (asset.status === 'Assigned') {
        asset.status = req.body.condition === 'Needs Repair' ? 'Damaged' : 'Available';
        if (req.body.condition) asset.condition = req.body.condition;

        if (session) {
          await asset.save({ session });
        } else {
          await asset.save();
        }
      }

      await recordAssetHistory(
        {
          asset: asset._id,
          department: assignment.department,
          actor: req.user._id,
          action: 'Asset Returned',
          description: `Asset returned from assignment #${assignment.assignmentCode || assignment._id}`,
          previousValue: 'Assigned',
          newValue: asset.status,
          relatedEntityType: 'Assignment',
          relatedEntityId: assignment._id,
        },
        session
      );

      return assignment;
    });

    const populated = await Assignment.findById(updatedAssignment._id)
      .populate('asset', 'assetCode name category status location')
      .populate('assignedToUser', 'name email userCode role')
      .populate('issuedBy', 'name email role')
      .populate('department', 'code name')
      .lean();

    return sendSuccess(res, {
      message: 'Asset returned successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateAssignment(req, res, next) {
  try {
    assertObjectId(req.params.id, 'assignment ID');
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      throw new ApiError(404, 'Assignment not found');
    }

    assertDepartmentAccess(req, assignment.department);

    if (req.body.expectedReturnDate) {
      const exp = new Date(req.body.expectedReturnDate);
      if (Number.isNaN(exp.getTime()) || exp < assignment.issueDate) {
        throw new ApiError(400, 'expectedReturnDate must be on or after issueDate');
      }
      assignment.expectedReturnDate = exp;
    }

    if (req.body.purpose !== undefined) assignment.purpose = req.body.purpose;
    if (req.body.notes !== undefined) assignment.notes = req.body.notes;
    if (req.body.status && ASSIGNMENT_STATUSES.includes(req.body.status)) {
      assignment.status = req.body.status;
    }

    await assignment.save();

    const populated = await Assignment.findById(assignment._id)
      .populate('asset', 'assetCode name category status location')
      .populate('assignedToUser', 'name email userCode role')
      .populate('issuedBy', 'name email role')
      .populate('department', 'code name')
      .lean();

    return sendSuccess(res, {
      message: 'Assignment updated successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}
