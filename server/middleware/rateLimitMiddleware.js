import { ApiError } from '../utils/ApiError.js';

/**
 * Lightweight in-memory rate limiter for authentication endpoints.
 */
export function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  max = 20,
  message = 'Too many authentication attempts. Please try again later.',
} = {}) {
  const store = new Map();

  return function rateLimitMiddleware(req, res, next) {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${ip}:${req.baseUrl}${req.path}`;
    const now = Date.now();

    const record = store.get(key);
    if (!record || now > record.resetAt) {
      store.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }

    record.count += 1;
    if (record.count > max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((record.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSeconds));
      return next(new ApiError(429, message));
    }

    return next();
  };
}
