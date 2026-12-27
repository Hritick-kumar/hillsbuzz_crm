import { Server as HttpServer } from 'http';
import { Server as SocketServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { logger } from '../config/logger';

let io: SocketServer | null = null;
const recentActiveUsers = new Map<string, number>();

export const markUserActive = (userId?: string): void => {
  if (!userId) return;
  recentActiveUsers.set(userId, Date.now());
};

export const isAnyUserOnlineOnCRM = (): boolean => {
  const cutoff = Date.now() - 90_000; // active within last 90 seconds
  for (const [uid, lastSeen] of recentActiveUsers.entries()) {
    if (lastSeen >= cutoff) return true;
    recentActiveUsers.delete(uid);
  }
  return false;
};

export const initSocketServer = (httpServer: HttpServer): SocketServer => {
  io = new SocketServer(httpServer, {
    cors: {
      origin: env.CLIENT_URL,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) {
      return next(new Error('Authentication required'));
    }
    try {
      const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as { sub: string };
      socket.data.userId = decoded.sub;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.data.userId as string;
    if (userId) {
      socket.join(`user:${userId}`);
      markUserActive(userId);
    }
    logger.debug({ userId, socketId: socket.id }, 'Socket client connected');

    socket.on('disconnect', () => {
      logger.debug({ userId, socketId: socket.id }, 'Socket client disconnected');
    });
  });

  return io;
};

export const emitToUser = (userId: string, event: string, payload: unknown): void => {
  if (!io) return;
  io.to(`user:${userId}`).emit(event, payload);
};
