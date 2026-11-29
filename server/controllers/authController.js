import { User } from '../models/User.js';
import { Department } from '../models/Department.js';
import { ROLES, ROLE_PERMISSIONS } from '../config/rbac.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/ApiResponse.js';
import {
  ACCESS_COOKIE_NAME,
  REFRESH_COOKIE_NAME,
  clearAuthCookies,
  parseCookies,
  setAuthCookies,
} from '../utils/cookies.js';
import { validateLoginInput, validatePasswordStrength, validateRegisterInput } from '../utils/authValidation.js';
import {
  isTokenRevoked,
  revokeTokenPayload,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../services/tokenService.js';
import { uploadImageBuffer } from '../services/uploadService.js';

const GENERIC_LOGIN_ERROR = 'Invalid email or password';

/**
 * POST /api/auth/register
 * Public registration always creates a Student account; privileged role assignment is blocked.
 */
export async function register(req, res, next) {
  try {
    if (req.body?.role && req.body.role !== ROLES.STUDENT) {
      return next(
        new ApiError(403, 'Privilege escalation blocked: cannot self-assign a privileged role')
      );
    }

    const { errors, name, email, password } = validateRegisterInput(req.body);
    if (errors.length > 0) {
      return next(new ApiError(400, 'Validation failed', errors));
    }

    const existingUser = await User.exists({ email });
    if (existingUser) {
      return next(new ApiError(409, 'An account with this email already exists'));
    }

    let departmentId = null;
    if (req.body?.department) {
      const dept = await Department.findById(req.body.department).select('_id');
      if (!dept) {
        return next(new ApiError(400, 'Invalid department reference'));
      }
      departmentId = dept._id;
    }

    const user = await User.create({
      name,
      email,
      passwordHash: password,
      role: ROLES.STUDENT,
      status: 'Active',
      department: departmentId,
      phone: typeof req.body?.phone === 'string' ? req.body.phone.trim() : '',
    });

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    setAuthCookies(res, { accessToken, refreshToken });

    return sendSuccess(res, {
      statusCode: 201,
      message: 'Registration successful',
      data: {
        user: user.toJSON(),
        accessToken,
        refreshToken,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/login
 * Authenticates credentials with bcryptjs and issues HttpOnly JWT cookies + tokens.
 */
export async function login(req, res, next) {
  try {
    const { errors, email, password } = validateLoginInput(req.body);
    if (errors.length > 0) {
      return next(new ApiError(400, 'Validation failed', errors));
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return next(new ApiError(401, GENERIC_LOGIN_ERROR));
    }

    const isPasswordMatch = await user.comparePassword(password);
    if (!isPasswordMatch) {
      return next(new ApiError(401, GENERIC_LOGIN_ERROR));
    }

    if (String(user.status || '').toLowerCase() !== 'active') {
      return next(new ApiError(403, 'Account is not active. Please contact an administrator.'));
    }

    user.lastLoginAt = new Date();
    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: user.lastLoginAt } });

    const accessToken = signAccessToken(user);
    const refreshToken = signRefreshToken(user);
    setAuthCookies(res, { accessToken, refreshToken });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Login successful',
      data: {
        user: user.toJSON(),
        accessToken,
        refreshToken,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/logout
 * Revokes active access & refresh tokens and clears HttpOnly auth cookies.
 */
export async function logout(req, res, next) {
  try {
    const cookies = parseCookies(req);
    const authHeader = req.headers.authorization;
    const accessToken =
      (authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null) ||
      cookies[ACCESS_COOKIE_NAME] ||
      null;
    const refreshToken = cookies[REFRESH_COOKIE_NAME] || req.body?.refreshToken || null;

    if (accessToken) {
      try {
        const decodedAccess = verifyAccessToken(accessToken);
        await revokeTokenPayload(decodedAccess, 'access');
      } catch {
        // Ignore expired/invalid token on logout
      }
    }

    if (refreshToken) {
      try {
        const decodedRefresh = verifyRefreshToken(refreshToken);
        await revokeTokenPayload(decodedRefresh, 'refresh');
      } catch {
        // Ignore expired/invalid refresh token on logout
      }
    }

    clearAuthCookies(res);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Logged out successfully',
      data: null,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile and RBAC permissions.
 */
export async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user._id)
      .select('-passwordHash')
      .populate('department', 'code name icon building');

    if (!user) {
      return next(new ApiError(404, 'User not found'));
    }

    const rbac = ROLE_PERMISSIONS[user.role] || { scope: 'self', permissions: [] };

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Authenticated user fetched',
      data: {
        user: user.toJSON(),
        rbac,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/refresh
 * Validates and rotates the refresh token, issuing a new access + refresh token pair.
 */
export async function refresh(req, res, next) {
  try {
    const cookies = parseCookies(req);
    const refreshToken = cookies[REFRESH_COOKIE_NAME] || req.body?.refreshToken || null;

    if (!refreshToken) {
      return next(new ApiError(401, 'Refresh token is required'));
    }

    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch (err) {
      clearAuthCookies(res);
      if (err.name === 'TokenExpiredError') {
        return next(new ApiError(401, 'Refresh token expired'));
      }
      return next(new ApiError(401, 'Invalid refresh token'));
    }

    const revoked = await isTokenRevoked(decoded.jti);
    if (revoked) {
      clearAuthCookies(res);
      return next(new ApiError(401, 'Refresh token has been revoked'));
    }

    const user = await User.findById(decoded.sub).select('-passwordHash');
    if (!user) {
      clearAuthCookies(res);
      return next(new ApiError(401, 'User no longer exists'));
    }
    if (String(user.status || '').toLowerCase() !== 'active') {
      clearAuthCookies(res);
      return next(new ApiError(403, 'Account is not active. Please contact an administrator.'));
    }

    // Rotate refresh token: revoke the used token and issue a fresh pair
    await revokeTokenPayload(decoded, 'refresh');
    const newAccessToken = signAccessToken(user);
    const newRefreshToken = signRefreshToken(user);
    setAuthCookies(res, { accessToken: newAccessToken, refreshToken: newRefreshToken });

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Token refreshed successfully',
      data: {
        user: user.toJSON(),
        accessToken: newAccessToken,
        refreshToken: newRefreshToken,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/auth/me
 * Allows the authenticated user to update their own profile name and phone only.
 */
export async function updateMe(req, res, next) {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return next(new ApiError(404, 'User not found'));
    }

    if (req.body.name !== undefined) {
      const cleanName = String(req.body.name).trim();
      if (cleanName.length < 2 || cleanName.length > 120) {
        return next(new ApiError(400, 'Name must be between 2 and 120 characters'));
      }
      user.name = cleanName;
    }

    if (req.body.phone !== undefined) {
      user.phone = String(req.body.phone).trim();
    }

    if (req.body.avatarUrl !== undefined) {
      user.avatarUrl = String(req.body.avatarUrl || '').trim();
    }

    await user.save();

    const populated = await User.findById(user._id)
      .select('-passwordHash')
      .populate('department', 'code name building')
      .lean();

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Profile updated successfully',
      data: { user: populated },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/me/avatar
 * Uploads a profile picture to Cloudinary (or local /uploads fallback) and updates avatarUrl.
 */
export async function uploadAvatar(req, res, next) {
  try {
    if (!req.file) {
      return next(new ApiError(400, 'Please select an image file to upload'));
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return next(new ApiError(404, 'User not found'));
    }

    const url = await uploadImageBuffer(req.file, 'avatars');
    user.avatarUrl = url;
    await user.save();

    const populated = await User.findById(user._id)
      .select('-passwordHash')
      .populate('department', 'code name building')
      .lean();

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Profile picture updated successfully',
      data: { user: populated, avatarUrl: url },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/change-password
 * Verifies current password and securely updates passwordHash.
 */
export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return next(new ApiError(400, 'Current password and new password are required'));
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    if (!user) {
      return next(new ApiError(404, 'User not found'));
    }

    const matches = await user.comparePassword(String(currentPassword));
    if (!matches) {
      return next(new ApiError(401, 'Current password is incorrect'));
    }

    const pwErrors = validatePasswordStrength(String(newPassword));
    if (pwErrors.length > 0) {
      return next(new ApiError(400, pwErrors[0], pwErrors));
    }

    user.passwordHash = String(newPassword);
    await user.save();

    return sendSuccess(res, {
      statusCode: 200,
      message: 'Password updated successfully',
    });
  } catch (err) {
    return next(err);
  }
}
