import mongoose from 'mongoose';
import { ROLES } from '../config/rbac.js';
import { ApiError } from './ApiError.js';

export function isValidObjectId(id) {
  return Boolean(id) && mongoose.Types.ObjectId.isValid(String(id));
}

export function assertObjectId(id, label = 'ID') {
  if (!isValidObjectId(id)) {
    throw new ApiError(400, `Invalid ${label}`);
  }
  return new mongoose.Types.ObjectId(String(id));
}

export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parsePagination(query = {}) {
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);

  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 20;
  const skip = (page - 1) * limit;

  return { page, limit, skip };
}

export function buildPaginationMeta({ page, limit, total }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}

/**
 * Derive authoritative department scope from authenticated user unless Super Admin.
 */
export function resolveScopedDepartment(req, requestedDeptId = null) {
  if (req.user?.role === ROLES.SUPER_ADMIN) {
    if (!requestedDeptId) return null;
    assertObjectId(requestedDeptId, 'department');
    return String(requestedDeptId);
  }

  if (!req.user?.department) {
    throw new ApiError(403, 'User is not assigned to any department');
  }

  if (requestedDeptId && String(requestedDeptId) !== String(req.user.department)) {
    throw new ApiError(403, 'Department Admin cannot create or assign resources in another department');
  }

  return String(req.user.department);
}

/**
 * Ensure a non-Super-Admin user can only access a resource belonging to their own department.
 */
export function assertDepartmentAccess(req, resourceDepartmentId) {
  if (req.user?.role === ROLES.SUPER_ADMIN) return;
  if (!req.user?.department || !resourceDepartmentId) {
    throw new ApiError(403, 'Access denied: department scope mismatch');
  }
  if (String(req.user.department) !== String(resourceDepartmentId)) {
    throw new ApiError(403, 'Access denied: cannot access or modify another department resource');
  }
}
