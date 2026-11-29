import { DisplayScreen, SCREEN_TYPES, SCREEN_ORIENTATIONS, SCREEN_RESOLUTIONS, SCREEN_STATUSES } from '../models/DisplayScreen.js';
import { Notice } from '../models/Notice.js';
import { Department } from '../models/Department.js';
import { ROLES } from '../config/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  assertObjectId,
  buildPaginationMeta,
  escapeRegex,
  parsePagination,
  assertDepartmentAccess,
} from '../utils/queryHelpers.js';
import { validatePlaylistItems } from '../validators/domainValidators.js';

export async function listDisplayScreens(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    if (req.user.role === ROLES.SUPER_ADMIN) {
      if (req.query.department) {
        if (req.query.department === 'all' || req.query.department === 'null') {
          filter.department = null;
        } else {
          assertObjectId(req.query.department, 'department');
          filter.department = req.query.department;
        }
      }
    } else {
      // Dept Admin sees screens assigned to their department or shared (null)
      filter.$or = [{ department: null }, { department: req.user.department }];
    }

    if (req.query.status) filter.status = req.query.status;
    if (req.query.building) filter.building = new RegExp(escapeRegex(req.query.building), 'i');
    if (req.query.search) {
      const regex = new RegExp(escapeRegex(req.query.search), 'i');
      filter.$or = [{ name: regex }, { screenCode: regex }, { location: regex }];
    }

    const [screens, total] = await Promise.all([
      DisplayScreen.find(filter)
        .populate('department', 'code name building')
        .populate({
          path: 'playlist.noticeId',
          select: 'title category priority status publishDate expiryDate',
        })
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      DisplayScreen.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Display screens fetched successfully',
      data: screens,
      meta: buildPaginationMeta({ page, limit, total }),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDisplayScreenById(req, res, next) {
  try {
    assertObjectId(req.params.id, 'screen ID');
    const screen = await DisplayScreen.findById(req.params.id)
      .populate('department', 'code name building')
      .populate({
        path: 'playlist.noticeId',
        select: 'title description category priority status publishDate expiryDate attachmentUrl',
      })
      .lean();

    if (!screen) {
      throw new ApiError(404, 'Display screen not found');
    }

    if (req.user.role !== ROLES.SUPER_ADMIN && screen.department) {
      assertDepartmentAccess(req, screen.department?._id || screen.department);
    }

    return sendSuccess(res, {
      message: 'Display screen fetched successfully',
      data: screen,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createDisplayScreen(req, res, next) {
  try {
    const { screenCode, name, building, location, type, orientation, resolution, department } = req.body;
    if (!screenCode || !name || !building || !location) {
      throw new ApiError(400, 'screenCode, name, building, and location are required');
    }

    const cleanCode = String(screenCode).trim().toUpperCase();
    const existing = await DisplayScreen.findOne({ screenCode: cleanCode });
    if (existing) {
      throw new ApiError(409, `Screen with code '${cleanCode}' already exists`);
    }

    let departmentId = null;
    if (req.user.role === ROLES.DEPARTMENT_ADMIN) {
      departmentId = req.user.department;
    } else if (req.user.role === ROLES.SUPER_ADMIN && department) {
      assertObjectId(department, 'department');
      const dept = await Department.findById(department);
      if (!dept) throw new ApiError(400, 'Department does not exist');
      departmentId = dept._id;
    }

    const screen = await DisplayScreen.create({
      screenCode: cleanCode,
      name: String(name).trim(),
      building: String(building).trim(),
      floor: req.body.floor || '',
      location: String(location).trim(),
      department: departmentId,
      type: type && SCREEN_TYPES.includes(type) ? type : 'Smart TV',
      orientation: orientation && SCREEN_ORIENTATIONS.includes(orientation) ? orientation : 'Landscape',
      resolution: resolution && SCREEN_RESOLUTIONS.includes(resolution) ? resolution : '1920x1080 (FHD)',
      status: req.body.status || 'Online',
      schedule: req.body.schedule || '08:00 AM – 08:00 PM',
      description: req.body.description || '',
      playlist: [],
    });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Display screen created successfully',
      data: screen,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateDisplayScreen(req, res, next) {
  try {
    assertObjectId(req.params.id, 'screen ID');
    const screen = await DisplayScreen.findById(req.params.id);
    if (!screen) {
      throw new ApiError(404, 'Display screen not found');
    }

    if (screen.department) {
      assertDepartmentAccess(req, screen.department);
    } else if (req.user.role !== ROLES.SUPER_ADMIN) {
      throw new ApiError(403, 'Only Super Admin can update campus-wide display screens');
    }

    if (req.body.screenCode && req.body.screenCode.toUpperCase() !== screen.screenCode) {
      const code = String(req.body.screenCode).trim().toUpperCase();
      const duplicate = await DisplayScreen.findOne({ _id: { $ne: screen._id }, screenCode: code });
      if (duplicate) throw new ApiError(409, `Screen code '${code}' already in use`);
      screen.screenCode = code;
    }

    if (req.body.name) screen.name = String(req.body.name).trim();
    if (req.body.building) screen.building = String(req.body.building).trim();
    if (req.body.floor !== undefined) screen.floor = req.body.floor;
    if (req.body.location) screen.location = String(req.body.location).trim();
    if (req.body.type && SCREEN_TYPES.includes(req.body.type)) screen.type = req.body.type;
    if (req.body.orientation && SCREEN_ORIENTATIONS.includes(req.body.orientation)) screen.orientation = req.body.orientation;
    if (req.body.resolution && SCREEN_RESOLUTIONS.includes(req.body.resolution)) screen.resolution = req.body.resolution;
    if (req.body.status && SCREEN_STATUSES.includes(req.body.status)) screen.status = req.body.status;
    if (req.body.schedule !== undefined) screen.schedule = req.body.schedule;
    if (req.body.description !== undefined) screen.description = req.body.description;

    await screen.save();

    return sendSuccess(res, {
      message: 'Display screen updated successfully',
      data: screen,
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateScreenPlaylist(req, res, next) {
  try {
    assertObjectId(req.params.id, 'screen ID');
    const screen = await DisplayScreen.findById(req.params.id);
    if (!screen) {
      throw new ApiError(404, 'Display screen not found');
    }

    if (screen.department) {
      assertDepartmentAccess(req, screen.department);
    }

    validatePlaylistItems(req.body.playlist);

    // Validate that all referenced notice documents actually exist in DB
    const noticeIds = req.body.playlist.map((p) => p.noticeId);
    if (noticeIds.length > 0) {
      const foundCount = await Notice.countDocuments({ _id: { $in: noticeIds } });
      if (foundCount !== noticeIds.length) {
        throw new ApiError(400, 'One or more referenced notices do not exist');
      }
    }

    screen.playlist = req.body.playlist;
    await screen.save();

    const populated = await DisplayScreen.findById(screen._id)
      .populate('department', 'code name building')
      .populate({
        path: 'playlist.noticeId',
        select: 'title category priority status publishDate expiryDate',
      })
      .lean();

    return sendSuccess(res, {
      message: 'Screen playlist updated successfully',
      data: populated,
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteDisplayScreen(req, res, next) {
  try {
    assertObjectId(req.params.id, 'screen ID');
    const screen = await DisplayScreen.findById(req.params.id);
    if (!screen) {
      throw new ApiError(404, 'Display screen not found');
    }

    if (screen.department) {
      assertDepartmentAccess(req, screen.department);
    } else if (req.user.role !== ROLES.SUPER_ADMIN) {
      throw new ApiError(403, 'Only Super Admin can delete campus-wide screens');
    }

    await DisplayScreen.findByIdAndDelete(screen._id);

    return sendSuccess(res, {
      message: 'Display screen deleted successfully',
      data: { id: screen._id },
    });
  } catch (err) {
    return next(err);
  }
}
