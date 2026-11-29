import { AssetHistory, HISTORY_ACTIONS } from '../models/AssetHistory.js';
import { ROLES } from '../config/rbac.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  assertObjectId,
  buildPaginationMeta,
  parsePagination,
} from '../utils/queryHelpers.js';

export async function listAssetHistory(req, res, next) {
  try {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {};

    // Scoping
    if (req.user.role === ROLES.SUPER_ADMIN) {
      if (req.query.department) {
        assertObjectId(req.query.department, 'department');
        filter.department = req.query.department;
      }
    } else {
      filter.department = req.user.department;
    }

    if (req.query.asset) {
      assertObjectId(req.query.asset, 'asset');
      filter.asset = req.query.asset;
    }
    if (req.query.action && HISTORY_ACTIONS.includes(req.query.action)) {
      filter.action = req.query.action;
    }
    if (req.query.actor) {
      assertObjectId(req.query.actor, 'actor user');
      filter.actor = req.query.actor;
    }

    const [history, total] = await Promise.all([
      AssetHistory.find(filter)
        .populate('asset', 'assetCode name category status location')
        .populate('actor', 'name email userCode role')
        .populate('department', 'code name')
        .sort({ occurredAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AssetHistory.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Asset history fetched successfully',
      data: history,
      meta: buildPaginationMeta({ page, limit, total }),
    });
  } catch (err) {
    return next(err);
  }
}
