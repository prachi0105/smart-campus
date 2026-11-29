import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { connectDB } from './config/db.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import departmentRoutes from './routes/departmentRoutes.js';
import userRoutes from './routes/userRoutes.js';
import assetRoutes from './routes/assetRoutes.js';
import assignmentRoutes from './routes/assignmentRoutes.js';
import maintenanceRoutes from './routes/maintenanceRoutes.js';
import historyRoutes from './routes/historyRoutes.js';
import noticeRoutes from './routes/noticeRoutes.js';
import screenRoutes from './routes/screenRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import studentRoutes from './routes/studentRoutes.js';
import placementRoutes from './routes/placementRoutes.js';
import { errorHandler, notFoundHandler } from './middleware/errorMiddleware.js';
import { ACCESS_COOKIE_NAME, parseCookies } from './utils/cookies.js';
import { verifyAccessToken } from './services/tokenService.js';
import { User } from './models/User.js';
import { deliverDueScheduledNotifications } from './services/notificationService.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();

  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim());

  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/departments', departmentRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/assets', assetRoutes);
  app.use('/api/assignments', assignmentRoutes);
  app.use('/api/maintenance', maintenanceRoutes);
  app.use('/api/history', historyRoutes);
  app.use('/api/notices', noticeRoutes);
  app.use('/api/display-screens', screenRoutes);
  app.use('/api/notifications', notificationRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/students', studentRoutes);
  app.use('/api/placements', placementRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export async function startServer() {
  const app = createApp();
  const server = http.createServer(app);

  const io = new SocketIOServer(server, {
    cors: {
      origin: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((o) => o.trim()),
      credentials: true,
    },
  });

  app.set('io', io);

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies({ headers: { cookie: socket.handshake.headers?.cookie || '' } });
      const authHeader = socket.handshake.headers?.authorization || '';
      const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
      const token = socket.handshake.auth?.token || bearer || cookies[ACCESS_COOKIE_NAME];

      if (!token) {
        return next(new Error('Authentication required for Socket.IO'));
      }

      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.sub).select('_id role department name status').lean();
      if (!user || String(user.status || '').toLowerCase() !== 'active') {
        return next(new Error('Invalid or inactive user session'));
      }

      socket.user = user;
      return next();
    } catch (err) {
      return next(new Error('Invalid socket authentication token'));
    }
  });

  io.on('connection', (socket) => {
    if (socket.user?._id) {
      socket.join(`user:${socket.user._id}`);
    }
    if (socket.user?.department) {
      socket.join(`department:${socket.user.department}`);
    }
    socket.on('join-department', (departmentId) => {
      if (
        departmentId &&
        (socket.user?.role === 'Super Admin' ||
          String(socket.user?.department || '') === String(departmentId))
      ) {
        socket.join(`department:${departmentId}`);
      }
    });
  });

  // Deliver due scheduled notifications every 30 seconds
  setInterval(() => {
    deliverDueScheduledNotifications(io).catch(() => {});
  }, 30000).unref();

  try {
    await connectDB();
    console.log('MongoDB connected');
  } catch (err) {
    console.warn(`MongoDB connection pending: ${err.message}`);
  }

  const port = Number(process.env.PORT) || 5000;
  return new Promise((resolve) => {
    server.listen(port, () => {
      console.log(`Server listening on http://localhost:${port}`);
      resolve({ app, server, io });
    });
  });
}

// Start automatically when executed directly (not imported by tests)
const isDirectExecution = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectExecution) {
  startServer();
}
