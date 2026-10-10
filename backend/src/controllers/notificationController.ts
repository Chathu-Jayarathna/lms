import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export const notificationController = {
  // GET /api/v1/student/notifications
  async getNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;

      const [notifications, unreadCount] = await Promise.all([
        prisma.notification.findMany({
          where: { recipientId: userId },
          orderBy: { createdAt: 'desc' },
          take: 50,
        }),
        prisma.notification.count({
          where: { recipientId: userId, isRead: false },
        }),
      ]);

      ApiResponse.success(res, {
        notifications,
        unreadCount,
        total: notifications.length,
      });
    } catch (err) {
      next(err);
    }
  },

  // PATCH /api/v1/student/notifications/:id/read
  async markAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const id = String(req.params.id);

      const notification = await prisma.notification.findFirst({
        where: { id, recipientId: userId },
      });

      if (!notification) {
        throw ApiError.notFound('Notification not found.');
      }

      const updated = await prisma.notification.update({
        where: { id },
        data: { isRead: true },
      });

      ApiResponse.success(res, { notification: updated }, 'Notification marked as read.');
    } catch (err) {
      next(err);
    }
  },

  // POST /api/v1/student/notifications/read-all
  async markAllAsRead(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;

      await prisma.notification.updateMany({
        where: { recipientId: userId, isRead: false },
        data: { isRead: true },
      });

      ApiResponse.success(res, null, 'All notifications marked as read.');
    } catch (err) {
      next(err);
    }
  },
};
