import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { RevokedToken } from '../models/RevokedToken.js';

function getAccessSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not configured');
  }
  return secret;
}

function getRefreshSecret() {
  if (process.env.JWT_REFRESH_SECRET) {
    return process.env.JWT_REFRESH_SECRET;
  }
  const baseSecret = getAccessSecret();
  return crypto.createHmac('sha256', baseSecret).update('scams-refresh-key').digest('hex');
}

export function getAccessExpiresIn() {
  return process.env.JWT_ACCESS_EXPIRES_IN || '15m';
}

export function getRefreshExpiresIn() {
  return process.env.JWT_REFRESH_EXPIRES_IN || process.env.JWT_EXPIRES_IN || '7d';
}

export function signAccessToken(user, expiresIn = getAccessExpiresIn()) {
  const jti = crypto.randomUUID();
  const payload = {
    sub: String(user._id),
    role: user.role,
    department: user.department ? String(user.department) : null,
    type: 'access',
    jti,
  };
  return jwt.sign(payload, getAccessSecret(), { expiresIn });
}

export function signRefreshToken(user, expiresIn = getRefreshExpiresIn()) {
  const jti = crypto.randomUUID();
  const payload = {
    sub: String(user._id),
    type: 'refresh',
    jti,
  };
  return jwt.sign(payload, getRefreshSecret(), { expiresIn });
}

export function verifyAccessToken(token) {
  const decoded = jwt.verify(token, getAccessSecret());
  if (decoded.type !== 'access' || !decoded.sub || !decoded.jti) {
    throw new Error('Invalid access token payload');
  }
  return decoded;
}

export function verifyRefreshToken(token) {
  const decoded = jwt.verify(token, getRefreshSecret());
  if (decoded.type !== 'refresh' || !decoded.sub || !decoded.jti) {
    throw new Error('Invalid refresh token payload');
  }
  return decoded;
}

export async function isTokenRevoked(jti) {
  if (!jti) return true;
  const existing = await RevokedToken.exists({ jti });
  return Boolean(existing);
}

export async function revokeTokenPayload(decoded, tokenType) {
  if (!decoded?.jti || !decoded?.exp) return;
  const expiresAt = new Date(decoded.exp * 1000);
  if (expiresAt <= new Date()) return;

  await RevokedToken.updateOne(
    { jti: decoded.jti },
    {
      $setOnInsert: {
        jti: decoded.jti,
        tokenType,
        userId: decoded.sub || null,
        expiresAt,
      },
    },
    { upsert: true }
  );
}
