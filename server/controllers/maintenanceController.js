import { MaintenanceTicket, MAINTENANCE_STATUSES, MAINTENANCE_PRIORITIES, MAINTENANCE_TYPES } from '../models/MaintenanceTicket.js';
import { PreventiveSchedule } from '../models/PreventiveSchedule.js';
import { Department } from '../models/Department.js';
import { Asset } from '../models/Asset.js';
import { Assignment } from '../models/Assignment.js';
import { User } from '../models/User.js';
import { ROLES } from '../config/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  assertObjectId,
  buildPaginationMeta,
  parsePagination,
  assertDepartmentAccess,
} from '../utils/queryHelpers.js';
import { recordAssetHistory, dispatchNotification } from '../services/auditService.js';
import { runInTransaction } from '../utils/transaction.js';

export async function listMaintenanceTickets(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    // RBAC Scope
    if (req.user.role === ROLES.SUPER_ADMIN) {
      if (req.query.department) {
        assertObjectId(req.query.department, 'department');
        filter.department = req.query.department;
      }
    } else if (req.user.role === ROLES.DEPARTMENT_ADMIN) {
      filter.department = req.user.department;
    } else {
      // Faculty / Student only see tickets they reported or are assigned as technician
      filter.$or = [
        { reportedBy: req.user._id },
        { assignedTechnician: req.user._id },
      ];
    }

    if (req.query.status) filter.status = req.query.status;
    if (req.query.priority) filter.priority = req.query.priority;
    if (req.query.type) filter.type = req.query.type;
    if (req.query.asset) {
      assertObjectId(req.query.asset, 'asset');
      filter.asset = req.query.asset;
    }

    const [tickets, total] = await Promise.all([
      MaintenanceTicket.find(filter)
        .populate('asset', 'assetCode name category status location')
        .populate('department', 'code name building')
        .populate('reportedBy', 'name email userCode role')
        .populate('assignedTechnician', 'name email userCode')
        .sort({ reportedDate: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      MaintenanceTicket.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Maintenance tickets fetched successfully',
      data: tickets,
      meta: buildPaginationMeta({ page, limit, total }),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getMaintenanceTicketById(req, res, next) {
  try {
    assertObjectId(req.params.id, 'ticket ID');
    const ticket = await MaintenanceTicket.findById(req.params.id)
      .populate('asset', 'assetCode name category status location brand model')
      .populate('department', 'code name building')
      .populate('reportedBy', 'name email userCode role phone')
      .populate('assignedTechnician', 'name email userCode phone')
      .lean();

    if (!ticket) {
      throw new ApiError(404, 'Maintenance ticket not found');
    }

    if (req.user.role !== ROLES.SUPER_ADMIN) {
      if (req.user.role === ROLES.DEPARTMENT_ADMIN) {
        assertDepartmentAccess(req, ticket.department?._id || ticket.department);
      } else if (
        String(ticket.reportedBy?._id) !== String(req.user._id) &&
        String(ticket.assignedTechnician?._id) !== String(req.user._id)
      ) {
        throw new ApiError(403, 'Permission denied');
      }
    }

    return sendSuccess(res, {
      message: 'Maintenance ticket fetched successfully',
      data: ticket,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createMaintenanceTicket(req, res, next) {
  try {
    const { asset: assetId, issue, priority, type, scheduledDate, estimatedCost, notes } = req.body;
    if (!assetId || !issue) {
      throw new ApiError(400, 'asset and issue description are required');
    }
    assertObjectId(assetId, 'asset ID');

    const asset = await Asset.findById(assetId);
    if (!asset) {
      throw new ApiError(404, 'Asset not found');
    }

    assertDepartmentAccess(req, asset.department);

    const prevAssetStatus = asset.status;

    const { result: ticket } = await runInTransaction(async (session) => {
      const ticketDoc = {
        ticketCode: req.body.ticketCode ? String(req.body.ticketCode).trim().toUpperCase() : undefined,
        asset: asset._id,
        department: asset.department,
        reportedBy: req.user._id,
        issue: String(issue).trim(),
        type: type && MAINTENANCE_TYPES.includes(type) ? type : 'Corrective',
        priority: priority && MAINTENANCE_PRIORITIES.includes(priority) ? priority : 'Medium',
        status: 'Pending',
        reportedDate: new Date(),
        scheduledDate: scheduledDate ? new Date(scheduledDate) : null,
        estimatedCost: estimatedCost ? Number(estimatedCost) : 0,
        notes: notes || '',
      };

      const [newTicket] = session
        ? await MaintenanceTicket.create([ticketDoc], { session })
        : [await MaintenanceTicket.create(ticketDoc)];

      // Move asset status to Under Maintenance
      asset.status = 'Under Maintenance';
      if (session) {
        await asset.save({ session });
      } else {
        await asset.save();
      }

      await recordAssetHistory(
        {
          asset: asset._id,
          department: asset.department,
          actor: req.user._id,
          action: 'Maintenance Started',
          description: `Maintenance ticket #${newTicket.ticketCode || newTicket._id} logged: ${issue}`,
          previousValue: prevAssetStatus,
          newValue: 'Under Maintenance',
          relatedEntityType: 'MaintenanceTicket',
          relatedEntityId: newTicket._id,
        },
        session
      );

      // Alert department coordinators
      await dispatchNotification(
        {
          title: `Maintenance Logged: ${asset.name}`,
          message: `${req.user.name} reported: "${issue}" for asset ${asset.assetCode}`,
          category: 'Maintenance Updates',
          priority: ticketDoc.priority === 'High' ? 'High' : 'Medium',
          recipientDepartment: asset.department,
          relatedEntityType: 'MaintenanceTicket',
          relatedEntityId: newTicket._id,
          relatedRoute: '/maintenance',
        },
        session
      );

      return newTicket;
    });

    const populated = await MaintenanceTicket.findById(ticket._id)
      .populate('asset', 'assetCode name category status location')
      .populate('department', 'code name building')
      .populate('reportedBy', 'name email userCode role')
      .lean();

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Maintenance ticket created successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateMaintenanceTicket(req, res, next) {
  try {
    assertObjectId(req.params.id, 'ticket ID');
    const ticket = await MaintenanceTicket.findById(req.params.id);
    if (!ticket) {
      throw new ApiError(404, 'Maintenance ticket not found');
    }

    assertDepartmentAccess(req, ticket.department);

    if (req.body.assignedTechnician !== undefined) {
      if (req.body.assignedTechnician === null || req.body.assignedTechnician === '') {
        ticket.assignedTechnician = null;
      } else {
        assertObjectId(req.body.assignedTechnician, 'technician user ID');
        const tech = await User.findById(req.body.assignedTechnician);
        if (!tech) throw new ApiError(400, 'Assigned technician user does not exist');
        ticket.assignedTechnician = tech._id;
      }
    }

    if (req.body.priority && MAINTENANCE_PRIORITIES.includes(req.body.priority)) {
      ticket.priority = req.body.priority;
    }
    if (req.body.type && MAINTENANCE_TYPES.includes(req.body.type)) {
      ticket.type = req.body.type;
    }
    if (req.body.status && MAINTENANCE_STATUSES.includes(req.body.status)) {
      ticket.status = req.body.status;
    }
    if (req.body.scheduledDate !== undefined) {
      ticket.scheduledDate = req.body.scheduledDate ? new Date(req.body.scheduledDate) : null;
    }
    if (req.body.estimatedCost !== undefined) ticket.estimatedCost = Number(req.body.estimatedCost);
    if (req.body.repairCost !== undefined) ticket.repairCost = Number(req.body.repairCost);
    if (req.body.notes !== undefined) ticket.notes = req.body.notes;
    if (req.body.issue) ticket.issue = String(req.body.issue).trim();

    await ticket.save();

    const populated = await MaintenanceTicket.findById(ticket._id)
      .populate('asset', 'assetCode name category status location')
      .populate('department', 'code name building')
      .populate('reportedBy', 'name email userCode role')
      .populate('assignedTechnician', 'name email userCode phone')
      .lean();

    return sendSuccess(res, {
      message: 'Maintenance ticket updated successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function completeMaintenanceTicket(req, res, next) {
  try {
    assertObjectId(req.params.id, 'ticket ID');
    const ticket = await MaintenanceTicket.findById(req.params.id);
    if (!ticket) {
      throw new ApiError(404, 'Maintenance ticket not found');
    }

    assertDepartmentAccess(req, ticket.department);

    if (ticket.status === 'Completed') {
      throw new ApiError(400, 'Ticket is already completed');
    }

    const asset = await Asset.findById(ticket.asset);
    if (!asset) {
      throw new ApiError(404, 'Associated asset not found');
    }

    const completionDate = req.body.completionDate ? new Date(req.body.completionDate) : new Date();
    const repairCost = req.body.repairCost !== undefined ? Number(req.body.repairCost) : ticket.estimatedCost;

    // RULE: "Preserve the asset's previous assignment state where necessary. Do not incorrectly mark an assigned asset as Available after maintenance."
    const activeAssignment = await Assignment.findOne({
      asset: asset._id,
      status: { $in: ['Active', 'Pending', 'Overdue'] },
    });

    const targetAssetStatus = activeAssignment ? 'Assigned' : 'Available';

    const { result: updatedTicket } = await runInTransaction(async (session) => {
      ticket.status = 'Completed';
      ticket.completionDate = completionDate;
      ticket.repairCost = repairCost;
      if (req.body.notes) {
        ticket.notes = `${ticket.notes ? ticket.notes + '\n' : ''}[Resolution: ${req.body.notes}]`;
      }

      if (session) {
        await ticket.save({ session });
      } else {
        await ticket.save();
      }

      asset.status = targetAssetStatus;
      if (req.body.condition) asset.condition = req.body.condition;

      if (session) {
        await asset.save({ session });
      } else {
        await asset.save();
      }

      await recordAssetHistory(
        {
          asset: asset._id,
          department: ticket.department,
          actor: req.user._id,
          action: 'Maintenance Completed',
          description: `Maintenance #${ticket.ticketCode || ticket._id} completed. Repaired at cost ₹${repairCost}`,
          previousValue: 'Under Maintenance',
          newValue: targetAssetStatus,
          relatedEntityType: 'MaintenanceTicket',
          relatedEntityId: ticket._id,
        },
        session
      );

      return ticket;
    });

    const populated = await MaintenanceTicket.findById(updatedTicket._id)
      .populate('asset', 'assetCode name category status location')
      .populate('department', 'code name building')
      .populate('reportedBy', 'name email userCode role')
      .populate('assignedTechnician', 'name email userCode phone')
      .lean();

    return sendSuccess(res, {
      message: 'Maintenance ticket completed successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

const DEFAULT_PREVENTIVE_TEMPLATES = [
  {
    scheduleCode: 'PM-01',
    title: 'Projector Lamp & Filter Check',
    deptCode: 'CSE',
    frequency: 'Every 30 days • Next: 2026-12-01',
    technician: 'R. Karthik',
    badge: 'Due Soon',
    badgeTone: 'warning',
    lastChecked: '2026-11-01',
  },
  {
    scheduleCode: 'PM-02',
    title: 'Oscilloscope Bench Calibration',
    deptCode: 'ECE',
    frequency: 'Quarterly • Next: 2026-12-10',
    technician: 'S. Nair',
    badge: 'Scheduled',
    badgeTone: 'info',
    lastChecked: '2026-09-10',
  },
  {
    scheduleCode: 'PM-03',
    title: 'HVAC Coolant & Filter Inspection',
    deptCode: 'ME',
    frequency: 'Monthly • Next: 2026-12-05',
    technician: 'A. Sharma',
    badge: 'On Track',
    badgeTone: 'success',
    lastChecked: '2026-11-05',
  },
  {
    scheduleCode: 'PM-04',
    title: 'Core Switch Firmware & UPS Test',
    deptCode: 'IT',
    frequency: 'Bi-weekly • Next: 2026-11-29',
    technician: 'V. Menon',
    badge: 'Due Soon',
    badgeTone: 'warning',
    lastChecked: '2026-11-15',
  },
];

export async function listPreventiveSchedules(req, res, next) {
  try {
    let count = await PreventiveSchedule.countDocuments();
    if (count === 0) {
      const depts = await Department.find().lean();
      const deptByCode = Object.fromEntries(depts.map((d) => [d.code, d._id]));
      await PreventiveSchedule.insertMany(
        DEFAULT_PREVENTIVE_TEMPLATES.map((t) => ({
          ...t,
          department: deptByCode[t.deptCode] || null,
        }))
      );
    }

    const filter = {};
    if (req.user.role !== ROLES.SUPER_ADMIN && req.user.department) {
      filter.$or = [{ department: req.user.department }, { department: null }];
    }

    const schedules = await PreventiveSchedule.find(filter)
      .populate('department', 'code name')
      .populate('lastCheckedBy', 'name email role')
      .sort({ scheduleCode: 1 })
      .lean();

    return sendSuccess(res, {
      message: 'Preventive schedules fetched successfully',
      data: schedules,
    });
  } catch (err) {
    return next(err);
  }
}

export async function logPreventiveCheck(req, res, next) {
  try {
    const rawId = String(req.params.id || '').trim();
    const query = /^[a-f\d]{24}$/i.test(rawId)
      ? { _id: rawId }
      : { scheduleCode: rawId.toUpperCase() };

    const schedule = await PreventiveSchedule.findOne(query);
    if (!schedule) {
      throw new ApiError(404, 'Preventive schedule not found');
    }

    if (schedule.department) {
      assertDepartmentAccess(req, schedule.department);
    }

    const today = new Date().toISOString().slice(0, 10);
    schedule.lastChecked = today;
    schedule.lastCheckedAt = new Date();
    schedule.lastCheckedBy = req.user._id;
    schedule.badge = 'Logged Today';
    schedule.badgeTone = 'success';
    if (req.body?.notes) {
      schedule.notes = String(req.body.notes).trim();
    }
    await schedule.save();

    const populated = await PreventiveSchedule.findById(schedule._id)
      .populate('department', 'code name')
      .populate('lastCheckedBy', 'name email role')
      .lean();

    return sendSuccess(res, {
      message: 'Preventive check logged successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}
