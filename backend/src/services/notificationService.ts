import { prisma } from '../lib/prisma.js';
import { NotificationType, EnrollmentStatus, AssignmentStatus } from '@prisma/client';
import { logger } from '../utils/logger.js';
import { emailService } from './emailService.js';

export type NotificationPreferenceCategory =
  | 'COURSE'
  | 'ASSESSMENT'
  | 'DEADLINE'
  | 'ANNOUNCEMENT'
  | 'DISCUSSION'
  | 'SYSTEM';

export interface CreateNotificationParams {
  recipientId: string;
  type?: NotificationType;
  title: string;
  content: string;
  courseId?: string | null;
  senderId?: string | null;
  actionUrl?: string | null;
  metadata?: Record<string, unknown> | string | null;
  deduplicationKey?: string;
  bypassPreferences?: boolean;
  preferenceCategory?: NotificationPreferenceCategory;
  deduplicationWindowMinutes?: number;
}

export function parseNotificationMetadata(raw?: string | null): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function serializeNotificationMetadata(
  metadata?: Record<string, unknown> | string | null,
  deduplicationKey?: string
): string | undefined {
  if (!metadata && !deduplicationKey) {
    return undefined;
  }
  if (typeof metadata === 'string') {
    if (!deduplicationKey) return metadata;
    const parsed = parseNotificationMetadata(metadata);
    if (parsed) {
      return JSON.stringify({ ...parsed, deduplicationKey });
    }
    return metadata;
  }
  const base = metadata && typeof metadata === 'object' ? { ...metadata } : {};
  if (deduplicationKey) {
    base.deduplicationKey = deduplicationKey;
  }
  return JSON.stringify(base);
}

export interface BroadcastAnnouncementParams {
  courseId: string;
  title: string;
  content: string;
  actorId?: string;
  preferenceCategory?: NotificationPreferenceCategory;
  deduplicationWindowMinutes?: number;
}

function resolveDefaultCategory(type: NotificationType): NotificationPreferenceCategory {
  switch (type) {
    case NotificationType.QUIZ:
      return 'ASSESSMENT';
    case NotificationType.ANNOUNCEMENT:
      return 'ANNOUNCEMENT';
    case NotificationType.COURSE:
      return 'COURSE';
    case NotificationType.SYSTEM:
    default:
      return 'SYSTEM';
  }
}

function isPreferenceAllowedFromRecord(
  userPrefs: {
    studyReminders?: boolean | null;
    inAppCourseNotifications?: boolean | null;
    inAppAssessmentNotifications?: boolean | null;
    inAppDeadlineReminders?: boolean | null;
    inAppAnnouncementNotifications?: boolean | null;
    inAppDiscussionNotifications?: boolean | null;
  } | null,
  category: NotificationPreferenceCategory
): boolean {
  if (!userPrefs || category === 'SYSTEM') {
    return true;
  }

  switch (category) {
    case 'COURSE':
      return userPrefs.inAppCourseNotifications !== false;
    case 'ASSESSMENT':
      return userPrefs.inAppAssessmentNotifications !== false;
    case 'DEADLINE':
      return userPrefs.studyReminders !== false && userPrefs.inAppDeadlineReminders !== false;
    case 'ANNOUNCEMENT':
      return userPrefs.inAppAnnouncementNotifications !== false;
    case 'DISCUSSION':
      return userPrefs.inAppDiscussionNotifications !== false;
    default:
      return true;
  }
}

export const notificationService = {
  /**
   * Checks whether a recipient allows in-app notifications for a category.
   */
  async isInAppPreferenceEnabled(
    recipientId: string,
    category: NotificationPreferenceCategory
  ): Promise<boolean> {
    if (category === 'SYSTEM' || typeof prisma.user?.findUnique !== 'function') {
      return true;
    }

    try {
      const user = await prisma.user.findUnique({
        where: { id: recipientId },
        select: {
          studyReminders: true,
          inAppCourseNotifications: true,
          inAppAssessmentNotifications: true,
          inAppDeadlineReminders: true,
          inAppAnnouncementNotifications: true,
          inAppDiscussionNotifications: true,
        },
      });
      return isPreferenceAllowedFromRecord(user, category);
    } catch {
      return true;
    }
  },

  /**
   * Creates a notification with preference enforcement and deduplication
   * to prevent duplicate alerts when requests are retried or repeated.
   */
  async createNotification(params: CreateNotificationParams) {
    const {
      recipientId,
      type = NotificationType.SYSTEM,
      title,
      content,
      courseId,
      senderId,
      actionUrl,
      metadata,
      deduplicationKey,
      bypassPreferences = false,
      preferenceCategory = resolveDefaultCategory(type),
      deduplicationWindowMinutes = 60,
    } = params;

    try {
      const allowed = bypassPreferences
        ? true
        : await this.isInAppPreferenceEnabled(recipientId, preferenceCategory);
      if (!allowed) {
        logger.info('Notification suppressed by user preference', {
          recipientId,
          type,
          preferenceCategory,
          title,
        });
        return null;
      }

      // Deduplication check: Has a notification with this title, type, and recipient
      // (and optional submission/review deduplication key) been created within the window?
      if (deduplicationWindowMinutes > 0 && typeof prisma.notification?.findFirst === 'function') {
        const threshold = new Date(Date.now() - deduplicationWindowMinutes * 60 * 1000);
        const dedupWhere: Record<string, unknown> = {
          recipientId,
          type,
          title,
          createdAt: { gte: threshold },
        };
        if (deduplicationKey) {
          dedupWhere.metadata = { contains: deduplicationKey };
        }
        const existing = await prisma.notification.findFirst({
          where: dedupWhere as any,
        });

        if (existing) {
          logger.info('Duplicate notification suppressed within window', {
            recipientId,
            type,
            title,
            existingId: existing.id,
          });
          return existing;
        }
      }

      const serializedMetadata = serializeNotificationMetadata(metadata, deduplicationKey);

      const notification = await prisma.notification.create({
        data: {
          recipientId,
          type,
          title,
          content,
          isRead: false,
          ...(courseId ? { courseId } : {}),
          ...(senderId ? { senderId } : {}),
          ...(actionUrl ? { actionUrl } : {}),
          ...(serializedMetadata ? { metadata: serializedMetadata } : {}),
        },
      });

      logger.info('Notification created', {
        id: notification.id,
        recipientId,
        type,
        title,
      });

      return notification;
    } catch (err) {
      logger.error('Failed to create notification', { err, recipientId, title });
      // Non-blocking: Notification failures should not break the primary business transaction
      return null;
    }
  },

  /**
   * Generates deduplicated upcoming assignment deadline reminders (within 48 hours)
   * for an actively enrolled student, respecting deadline reminder preferences.
   */
  async dispatchDueAssignmentRemindersForUser(studentId: string): Promise<number> {
    if (
      typeof prisma.enrollment?.findMany !== 'function' ||
      typeof prisma.assignment?.findMany !== 'function'
    ) {
      return 0;
    }

    try {
      const enabled = await this.isInAppPreferenceEnabled(studentId, 'DEADLINE');
      if (!enabled) {
        return 0;
      }

      const now = new Date();
      const horizon = new Date(now.getTime() + 48 * 60 * 60 * 1000);

      const enrollments = await prisma.enrollment.findMany({
        where: {
          userId: studentId,
          status: EnrollmentStatus.ACTIVE,
        },
        select: { courseId: true },
      });

      if (!enrollments || enrollments.length === 0) {
        return 0;
      }

      const courseIds = enrollments.map((e) => e.courseId);

      const upcomingAssignments = await prisma.assignment.findMany({
        where: {
          courseId: { in: courseIds },
          status: AssignmentStatus.PUBLISHED,
          dueDate: {
            gte: now,
            lte: horizon,
          },
          submissions: {
            none: {
              studentId,
            },
          },
        },
        include: {
          course: {
            select: { id: true, title: true },
          },
        },
        take: 10,
      });

      let createdCount = 0;
      for (const assignment of upcomingAssignments) {
        if (!assignment.dueDate) continue;
        const hoursLeft = Math.max(
          1,
          Math.ceil((assignment.dueDate.getTime() - now.getTime()) / (60 * 60 * 1000))
        );
        const deadlineText =
          hoursLeft <= 24
            ? `in ${hoursLeft} hour${hoursLeft === 1 ? '' : 's'}`
            : `on ${assignment.dueDate.toLocaleDateString()}`;

        const created = await this.createNotification({
          recipientId: studentId,
          type: NotificationType.COURSE,
          courseId: assignment.courseId,
          preferenceCategory: 'DEADLINE',
          title: `Deadline Reminder: ${assignment.title}`,
          content: `[${assignment.course.title}] "${assignment.title}" is due ${deadlineText}. Submit your work in the course workspace before the deadline.`,
          deduplicationWindowMinutes: 24 * 60,
        });

        if (created) {
          createdCount += 1;
        }
      }

      return createdCount;
    } catch (err) {
      logger.warn('Failed to dispatch upcoming assignment deadline reminders', { err, studentId });
      return 0;
    }
  },

  /**
   * Broadcasts an announcement to actively enrolled learners of a course,
   * enforcing per-user preferences and announcement deduplication.
   */
  async broadcastCourseAnnouncement(params: BroadcastAnnouncementParams) {
    const {
      courseId,
      title,
      content,
      actorId,
      preferenceCategory = 'ANNOUNCEMENT',
      deduplicationWindowMinutes = 15,
    } = params;

    try {
      const course = await prisma.course.findUnique({
        where: { id: courseId },
        select: { id: true, title: true },
      });

      if (!course) {
        return { count: 0 };
      }

      const formattedTitle = `Announcement: ${title}`;
      const formattedContent = `[${course.title}] ${content}`;

      if (deduplicationWindowMinutes > 0 && typeof prisma.notification?.findFirst === 'function') {
        const threshold = new Date(Date.now() - deduplicationWindowMinutes * 60 * 1000);
        const duplicateBroadcast = await prisma.notification.findFirst({
          where: {
            courseId,
            type: NotificationType.ANNOUNCEMENT,
            title: formattedTitle,
            createdAt: { gte: threshold },
          },
        });
        if (
          duplicateBroadcast &&
          duplicateBroadcast.courseId === courseId &&
          duplicateBroadcast.title === formattedTitle
        ) {
          logger.info('Duplicate course announcement broadcast suppressed within window', {
            courseId,
            title: formattedTitle,
          });
          return { count: 0, deduplicated: true };
        }
      }

      // Fetch active and completed enrollments with user contact and preference details
      const enrollments = await prisma.enrollment.findMany({
        where: {
          courseId,
          status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
        },
        select: {
          userId: true,
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              emailNotifications: true,
              studyReminders: true,
              inAppCourseNotifications: true,
              inAppAssessmentNotifications: true,
              inAppDeadlineReminders: true,
              inAppAnnouncementNotifications: true,
              inAppDiscussionNotifications: true,
            },
          },
        },
      });

      if (enrollments.length === 0) {
        return { count: 0 };
      }

      const inAppRecipients = enrollments.filter((e) =>
        isPreferenceAllowedFromRecord(e.user || null, preferenceCategory)
      );

      if (inAppRecipients.length > 0) {
        const notificationsData = inAppRecipients.map((e) => ({
          recipientId: e.userId,
          senderId: actorId || null,
          type: NotificationType.ANNOUNCEMENT,
          courseId,
          title: formattedTitle,
          content: formattedContent,
          isRead: false,
        }));

        await prisma.notification.createMany({
          data: notificationsData,
        });
      }

      // Dispatch optional external emails to opted-in enrolled learners in non-blocking fashion
      for (const e of enrollments) {
        if (e.user?.email && e.user.emailNotifications !== false) {
          emailService
            .sendCourseAnnouncementEmail({
              to: e.user.email,
              name: e.user.name || 'Learner',
              courseTitle: course.title,
              announcementTitle: title,
              announcementContent: content,
            })
            .catch((err) => {
              logger.warn('Failed to dispatch course announcement email to enrollee', {
                recipientId: e.userId,
                err,
              });
            });
        }
      }

      logger.info('Course announcement broadcast to enrollees', {
        courseId,
        recipientsCount: inAppRecipients.length,
        totalEnrollments: enrollments.length,
        actorId,
      });

      return { count: inAppRecipients.length };
    } catch (err) {
      logger.error('Failed to broadcast course announcement', { err, courseId, title });
      return { count: 0 };
    }
  },
};
