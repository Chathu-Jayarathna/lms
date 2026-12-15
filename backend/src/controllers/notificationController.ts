import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { NotificationType, Role } from '@prisma/client';
import { emailService } from '../services/emailService.js';
import { notificationService, parseNotificationMetadata } from '../services/notificationService.js';
import { z } from 'zod';

function enrichNotificationItem<T extends { metadata?: string | null; actionUrl?: string | null; courseId?: string | null }>(
  item: T,
  role?: Role
) {
  const meta = parseNotificationMetadata(item.metadata);
  const fallbackUrl =
    !item.actionUrl && item.courseId
      ? role === Role.ADMIN
        ? `/admin/courses/${item.courseId}`
        : role === Role.INSTRUCTOR
        ? `/instructor/courses/${item.courseId}/edit`
        : `/student/courses/${item.courseId}`
      : null;

  return {
    ...item,
    actionUrl: item.actionUrl || fallbackUrl,
    meta,
  };
}

const updateNotificationPreferencesSchema = z
  .object({
    emailNotifications: z.boolean().optional(),
    studyReminders: z.boolean().optional(),
    inAppCourseNotifications: z.boolean().optional(),
    inAppAssessmentNotifications: z.boolean().optional(),
    inAppDeadlineReminders: z.boolean().optional(),
    inAppAnnouncementNotifications: z.boolean().optional(),
    inAppDiscussionNotifications: z.boolean().optional(),
  })
  .strict();

const preferenceSelect = {
  emailNotifications: true,
  studyReminders: true,
  inAppCourseNotifications: true,
  inAppAssessmentNotifications: true,
  inAppDeadlineReminders: true,
  inAppAnnouncementNotifications: true,
  inAppDiscussionNotifications: true,
} as const;

export const notificationController = {
  // GET /api/v1/notifications or /api/v1/student/notifications
  async getNotifications(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const { status, type, page = 1, limit = 50 } = req.query as {
        status?: string;
        type?: NotificationType;
        page?: number;
        limit?: number;
      };

      if (req.user?.role === Role.STUDENT) {
        await notificationService.dispatchDueAssignmentRemindersForUser(userId);
      }

      const pageNum = Math.max(1, Number(page) || 1);
      const limitNum = Math.min(100, Math.max(1, Number(limit) || 50));
      const skip = (pageNum - 1) * limitNum;

      const whereClause: Record<string, unknown> = {
        recipientId: userId,
      };

      if (status === 'UNREAD') {
        whereClause.isRead = false;
      } else if (status === 'READ') {
        whereClause.isRead = true;
      }

      if (type) {
        whereClause.type = type;
      }

      const [notifications, totalMatching, unreadCount] = await Promise.all([
        prisma.notification.findMany({
          where: whereClause,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limitNum,
        }),
        prisma.notification.count({ where: whereClause }),
        prisma.notification.count({
          where: { recipientId: userId, isRead: false },
        }),
      ]);

      ApiResponse.success(res, {
        notifications: notifications.map((n) => enrichNotificationItem(n as any, req.user?.role)),
        unreadCount,
        total: totalMatching,
        page: pageNum,
        limit: limitNum,
      });
    } catch (err) {
      next(err);
    }
  },

  // PATCH /api/v1/notifications/:id/read or /api/v1/student/notifications/:id/read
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

      ApiResponse.success(
        res,
        { notification: enrichNotificationItem(updated as any, req.user?.role) },
        'Notification marked as read.'
      );
    } catch (err) {
      next(err);
    }
  },

  // PATCH /api/v1/notifications/:id/unread or /api/v1/student/notifications/:id/unread
  async markAsUnread(req: Request, res: Response, next: NextFunction): Promise<void> {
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
        data: { isRead: false },
      });

      ApiResponse.success(
        res,
        { notification: enrichNotificationItem(updated as any, req.user?.role) },
        'Notification marked as unread.'
      );
    } catch (err) {
      next(err);
    }
  },

  // POST /api/v1/notifications/read-all or /api/v1/student/notifications/read-all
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

  // GET /api/v1/notifications/preferences
  async getPreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: preferenceSelect,
      });

      if (!user) {
        throw ApiError.notFound('User not found.');
      }

      ApiResponse.success(res, { preferences: user }, 'Notification preferences retrieved.');
    } catch (err) {
      next(err);
    }
  },

  // PATCH /api/v1/notifications/preferences
  async updatePreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const parsed = updateNotificationPreferencesSchema.safeParse(req.body);
      if (!parsed.success) {
        throw ApiError.badRequest('Invalid notification preferences payload.');
      }

      const data = parsed.data;
      if (Object.keys(data).length === 0) {
        throw ApiError.badRequest('At least one notification preference must be provided.');
      }

      const updated = await prisma.user.update({
        where: { id: userId },
        data,
        select: preferenceSelect,
      });

      ApiResponse.success(res, { preferences: updated }, 'Notification preferences updated.');
    } catch (err) {
      next(err);
    }
  },

  // DELETE /api/v1/notifications/:id
  async deleteNotification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const id = String(req.params.id);

      const notification = await prisma.notification.findFirst({
        where: { id, recipientId: userId },
      });

      if (!notification) {
        throw ApiError.notFound('Notification not found.');
      }

      await prisma.notification.delete({
        where: { id },
      });

      ApiResponse.success(res, { id }, 'Notification deleted successfully.');
    } catch (err) {
      next(err);
    }
  },

  // GET /api/v1/notifications/email-status
  getEmailStatus(_req: Request, res: Response): void {
    const status = emailService.getStatus();
    ApiResponse.success(res, status, 'Email service status retrieved.');
  },
};

