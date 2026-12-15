import { Request, Response, NextFunction } from 'express';
import { EnrollmentStatus, Role } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

import {
  assertStudentProgrammeApprovalForCourse,
  isAssignedProgrammeTrainer,
} from '../services/courseAccessService.js';

const bookmarkLessonSchema = z.object({
  lessonId: z.string().uuid('lessonId must be a valid UUID.'),
  note: z.string().trim().max(500, 'Bookmark note cannot exceed 500 characters.').nullable().optional(),
});

export const studentLearningController = {
  async listBookmarks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const bookmarks = await prisma.lessonBookmark.findMany({
        where: { userId },
        include: {
          lesson: {
            select: {
              id: true,
              title: true,
              contentType: true,
              durationMinutes: true,
              ordering: true,
              module: { select: { id: true, title: true } },
            },
          },
          course: {
            select: { id: true, title: true, category: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      ApiResponse.success(res, { bookmarks, total: bookmarks.length });
    } catch (err) {
      next(err);
    }
  },

  async saveBookmark(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const { lessonId, note } = bookmarkLessonSchema.parse(req.body);

      const lesson = await prisma.lesson.findUnique({
        where: { id: lessonId },
        include: { module: { include: { course: { select: { id: true, instructorId: true, programmeId: true } } } } },
      });
      if (!lesson) {
        throw ApiError.notFound(`Lesson with ID ${lessonId} not found.`);
      }

      const courseId = lesson.module.course.id;
      const isTrainerAssigned =
        user.role === Role.INSTRUCTOR &&
        (lesson.module.course.instructorId === user.id ||
          (await isAssignedProgrammeTrainer(user.id, lesson.module.course.programmeId)));
      if (user.role !== Role.ADMIN && !isTrainerAssigned) {
        if (user.role === Role.STUDENT) {
          await assertStudentProgrammeApprovalForCourse(user, lesson.module.course.programmeId);
        }
        const enrollment = await prisma.enrollment.findUnique({
          where: { userId_courseId: { userId: user.id, courseId } },
        });
        if (!enrollment || enrollment.status === EnrollmentStatus.DROPPED) {
          throw ApiError.forbidden(
            'Active course enrollment is required to bookmark lessons.',
            'ENROLLMENT_REQUIRED'
          );
        }
      }

      const bookmark = await prisma.lessonBookmark.upsert({
        where: { userId_lessonId: { userId: user.id, lessonId } },
        update: { note: note ?? null },
        create: {
          userId: user.id,
          lessonId,
          courseId,
          note: note ?? null,
        },
        include: {
          lesson: { select: { id: true, title: true, contentType: true } },
          course: { select: { id: true, title: true } },
        },
      });

      if (typeof prisma.learningActivity?.create === 'function') {
        prisma.learningActivity
          .create({
            data: {
              userId: user.id,
              courseId,
              lessonId,
              activityType: 'BOOKMARK_ADDED',
              title: `Bookmarked lesson: ${lesson.title}`,
            },
          })
          .catch(() => {});
      }

      ApiResponse.created(res, { bookmark }, 'Lesson bookmarked successfully.');
    } catch (err) {
      next(err);
    }
  },

  async removeBookmark(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const lessonId = req.params.lessonId as string;

      const existing = await prisma.lessonBookmark.findUnique({
        where: { userId_lessonId: { userId, lessonId } },
      });
      if (!existing) {
        throw ApiError.notFound('Bookmark not found for this lesson.');
      }

      await prisma.lessonBookmark.delete({
        where: { userId_lessonId: { userId, lessonId } },
      });

      ApiResponse.success(res, { lessonId }, 'Bookmark removed.');
    } catch (err) {
      next(err);
    }
  },

  async getStudyActivityHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;
      const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '30', 10)));
      const courseId = req.query.courseId as string | undefined;

      const [activities, resumeCourses] = await Promise.all([
        prisma.learningActivity.findMany({
          where: {
            userId,
            ...(courseId ? { courseId } : {}),
          },
          include: {
            course: { select: { id: true, title: true } },
            lesson: { select: { id: true, title: true, contentType: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: limit,
        }),
        prisma.enrollment.findMany({
          where: {
            userId,
            status: { not: EnrollmentStatus.DROPPED },
            lastAccessedAt: { not: null },
          },
          include: {
            course: { select: { id: true, title: true, category: true } },
            lastLesson: { select: { id: true, title: true, contentType: true } },
          },
          orderBy: { lastAccessedAt: 'desc' },
          take: 10,
        }),
      ]);

      ApiResponse.success(res, {
        activities,
        resumeCourses: resumeCourses.map((e) => ({
          enrollmentId: e.id,
          courseId: e.courseId,
          courseTitle: e.course.title,
          category: e.course.category,
          lastAccessedAt: e.lastAccessedAt,
          lastLesson: e.lastLesson,
          status: e.status,
        })),
      });
    } catch (err) {
      next(err);
    }
  },
};
