import { getDatabaseStatus } from '../config/db.js';
import { sendSuccess } from '../utils/ApiResponse.js';

/**
 * Health check handler reporting server uptime and database state.
 */
export function getHealth(req, res) {
  return sendSuccess(res, {
    message: 'Smart Campus & Asset Management API is running',
    data: {
      status: 'ok',
      environment: process.env.NODE_ENV || 'development',
      database: getDatabaseStatus(),
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
}
