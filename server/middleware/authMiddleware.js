import { User } from '../models/User.js';
import { ROLES } from '../config/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { ACCESS_COOKIE_NAME, parseCookies } from '../utils/cookies.js';
import { isTokenRevoked, verifyAccessToken } from '../services/tokenService.js';

function extractAccessToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req);
  return cookies[ACCESS_COOKIE_NAME] || null;
}

async function resolveAuthenticatedUser(token) {
  const decoded = verifyAccessToken(token);
  const revoked = await isTokenRevoked(decoded.jti);
  if (revoked) {
    throw new ApiError(401, 'Authentication token has been revoked');
  }

  // Always load fresh role and department from DB; never trust JWT claims blindly
  const user = await User.findById(decoded.sub).select('-passwordHash');
  if (!user) {
    throw new ApiError(401, 'Authentication failed: user no longer exists');
  }
  if (user.status !== 'Active') {
    throw new ApiError(403, 'Account is not active. Please contact an administrator.');
  }

  return { user, decoded };
}

/**
 * Require a valid, non-revoked access token and active user record.
 */
export async function authenticateUser(req, _res, next) {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      return next(new ApiError(401, 'Authentication required'));
    }

    const { user, decoded } = await resolveAuthenticatedUser(token);
    req.user = user;
    req.auth = { jti: decoded.jti, exp: decoded.exp };
    return next();
  } catch (err) {
    if (err instanceof ApiError) return next(err);
    if (err.name === 'TokenExpiredError') {
      return next(new ApiError(401, 'Authentication token expired'));
    }
    return next(new ApiError(401, 'Invalid authentication token'));
  }
}

/**
 * Attach req.user when a valid access token is present, otherwise continue unauthenticated.
 */
export async function optionalAuthenticateUser(req, _res, next) {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      req.user = null;
      return next();
    }
    const { user, decoded } = await resolveAuthenticatedUser(token);
    req.user = user;
    req.auth = { jti: decoded.jti, exp: decoded.exp };
    return next();
  } catch {
    req.user = null;
    return next();
  }
}

/**
 * Restrict route access to one or more allowed roles.
 */
export function authorizeRoles(...allowedRoles) {
  return function roleGuard(req, _res, next) {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action'));
    }
    return next();
  };
}

function defaultDepartmentResolver(req) {
  return (
    req.params?.departmentId ||
    req.body?.department ||
    req.body?.departmentId ||
    req.query?.department ||
    req.query?.departmentId ||
    null
  );
}

/**
 * Enforce department-level isolation. Super Admin bypasses department scope.
 */
export function authorizeDepartment(getTargetDepartmentId = defaultDepartmentResolver) {
  return async function departmentGuard(req, _res, next) {
    try {
      if (!req.user) {
        return next(new ApiError(401, 'Authentication required'));
      }

      if (req.user.role === ROLES.SUPER_ADMIN) {
        return next();
      }

      if (!req.user.department) {
        return next(new ApiError(403, 'User is not assigned to any department'));
      }

      const targetDepartmentId = await getTargetDepartmentId(req);
      if (!targetDepartmentId) {
        return next(new ApiError(400, 'Target department identifier is required'));
      }

      if (String(req.user.department) !== String(targetDepartmentId)) {
        return next(
          new ApiError(403, 'Access denied: cannot access or modify another department resource')
        );
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}
