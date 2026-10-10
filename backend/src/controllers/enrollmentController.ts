import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { EnrollmentStatus, PublicationStatus, Role } from '@prisma/client';
import { logger } from '../utils/logger.js';

export const enrollmentController = {
  async enrollInCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = (req.params.courseId || req.params.id) as string;
      const currentUser = req.user!;
      let targetUserId = currentUser.id;

      // Administrators may enroll another user directly, but non-admins ALWAYS derive targetUserId from server principal
      if (currentUser.role === Role.ADMIN && req.body.userId) {
        targetUserId = req.body.userId;
      }

      // 1. Verify target user exists and is active
      const user = await prisma.user.findUnique({
        where: { id: targetUserId },
      });
      if (!user) {
        throw ApiError.notFound(`User with ID ${targetUserId} not found.`);
      }

      // 2. Verify course exists and publication status
      const course = await prisma.course.findUnique({
        where: { id: courseId },
        include: {
          instructor: { select: { id: true, name: true } },
          programme: { select: { id: true, title: true } },
        },
      });

      if (!course) {
        throw ApiError.notFound(`Course with ID ${courseId} not found.`);
      }

      if (course.publicationStatus !== PublicationStatus.PUBLISHED && currentUser.role !== Role.ADMIN) {
        throw ApiError.badRequest('Cannot enroll in a course that is not currently published.');
      }

      // 3. Atomically check and execute enrollment inside a database transaction
      const { enrollment, isReactivation } = await prisma.$transaction(async (tx) => {
        const existingEnrollment = await tx.enrollment.findUnique({
          where: {
            userId_courseId: {
              userId: targetUserId,
              courseId,
            },
          },
        });

        if (existingEnrollment) {
          if (existingEnrollment.status === EnrollmentStatus.ACTIVE) {
            throw ApiError.conflict('User is already actively enrolled in this course.', 'ALREADY_ENROLLED');
          }

          // Reactivate dropped/completed enrollment
          const reactivated = await tx.enrollment.update({
            where: { id: existingEnrollment.id },
            data: {
              status: EnrollmentStatus.ACTIVE,
              enrolledAt: new Date(),
            },
          });

          return { enrollment: reactivated, isReactivation: true };
        }

        const newEnrollment = await tx.enrollment.create({
          data: {
            userId: targetUserId,
            courseId,
            status: EnrollmentStatus.ACTIVE,
          },
        });

        return { enrollment: newEnrollment, isReactivation: false };
      });

      logger.info(
        isReactivation ? 'Course enrollment reactivated' : 'Student enrolled in course successfully',
        {
          userId: targetUserId,
          courseId,
          enrollmentId: enrollment.id,
          enrolledBy: currentUser.id,
        }
      );

      ApiResponse.success(
        res,
        { enrollment, course },
        isReactivation ? 'Enrollment reactivated successfully' : 'Enrolled in course successfully',
        isReactivation ? 200 : 201
      );
    } catch (err) {
      next(err);
    }
  },

  async getMyEnrolledCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;

      const enrollments = await prisma.enrollment.findMany({
        where: { userId },
        orderBy: { enrolledAt: 'desc' },
        include: {
          course: {
            include: {
              instructor: {
                select: { id: true, name: true, email: true },
              },
              programme: {
                select: { id: true, title: true, programmeType: true },
              },
              modules: {
                include: {
                  lessons: {
                    where: { publicationStatus: PublicationStatus.PUBLISHED },
                    select: { id: true },
                  },
                },
              },
            },
          },
        },
      });

      // Calculate progress for each enrollment
      const coursesWithProgress = await Promise.all(
        enrollments.map(async (enrollment) => {
          const totalPublishedLessons = enrollment.course.modules.reduce(
            (acc, m) => acc + m.lessons.length,
            0
          );

          const completedLessonsCount = await prisma.lessonProgress.count({
            where: {
              userId,
              isCompleted: true,
              lesson: {
                module: {
                  courseId: enrollment.course.id,
                },
                publicationStatus: PublicationStatus.PUBLISHED,
              },
            },
          });

          const progressPercentage =
            totalPublishedLessons > 0
              ? Math.round((completedLessonsCount / totalPublishedLessons) * 100)
              : 0;

          return {
            enrollmentId: enrollment.id,
            status: enrollment.status,
            enrolledAt: enrollment.enrolledAt,
            completedAt: enrollment.completedAt,
            progressPercentage,
            completedLessonsCount,
            totalLessonsCount: totalPublishedLessons,
            course: {
              id: enrollment.course.id,
              title: enrollment.course.title,
              description: enrollment.course.description,
              publicationStatus: enrollment.course.publicationStatus,
              instructor: enrollment.course.instructor,
              programme: enrollment.course.programme,
            },
          };
        })
      );

      ApiResponse.success(res, {
        enrollments: coursesWithProgress,
        total: coursesWithProgress.length,
      });
    } catch (err) {
      next(err);
    }
  },

  async getCourseProgress(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = (req.params.courseId || req.params.id) as string;
      const userId = req.user!.id;

      const enrollment = await prisma.enrollment.findUnique({
        where: {
          userId_courseId: {
            userId,
            courseId,
          },
        },
      });

      if (!enrollment) {
        throw ApiError.forbidden('You are not enrolled in this course.', 'NOT_ENROLLED');
      }

      const totalPublishedLessons = await prisma.lesson.count({
        where: {
          module: { courseId },
          publicationStatus: PublicationStatus.PUBLISHED,
        },
      });

      const completedRecords = await prisma.lessonProgress.findMany({
        where: {
          userId,
          isCompleted: true,
          lesson: {
            module: { courseId },
            publicationStatus: PublicationStatus.PUBLISHED,
          },
        },
        select: {
          lessonId: true,
          completedAt: true,
        },
      });

      const completedCount = completedRecords.length;
      const progressPercentage =
        totalPublishedLessons > 0
          ? Math.round((completedCount / totalPublishedLessons) * 100)
          : 0;

      ApiResponse.success(res, {
        courseId,
        enrollmentId: enrollment.id,
        enrollmentStatus: enrollment.status,
        enrolledAt: enrollment.enrolledAt,
        completedAt: enrollment.completedAt,
        totalLessons: totalPublishedLessons,
        completedLessonsCount: completedCount,
        progressPercentage,
        isCompleted: enrollment.status === EnrollmentStatus.COMPLETED,
        completedLessonIds: completedRecords.map((r) => r.lessonId),
        completedDetails: completedRecords,
      });
    } catch (err) {
      next(err);
    }
  },

  async markLessonComplete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const lessonId = (req.params.lessonId || req.params.id) as string;
      const userId = req.user!.id;

      // 1. Fetch lesson and determine course
      const lesson = await prisma.lesson.findUnique({
        where: { id: lessonId },
        include: { module: true },
      });

      if (!lesson) {
        throw ApiError.notFound(`Lesson with ID ${lessonId} not found.`);
      }

      const courseId = ((req.params.courseId as string) || lesson.module.courseId);
      if (req.params.courseId && lesson.module.courseId !== (req.params.courseId as string)) {
        throw ApiError.badRequest('Lesson does not belong to the specified course.');
      }

      // 2. Check active enrollment
      const enrollment = await prisma.enrollment.findUnique({
        where: {
          userId_courseId: {
            userId,
            courseId,
          },
        },
      });

      if (!enrollment || enrollment.status === EnrollmentStatus.DROPPED) {
        throw ApiError.forbidden(
          'You must be actively enrolled in this course to record progress.',
          'ENROLLMENT_REQUIRED'
        );
      }

      // 3. Atomically upsert progress and update course completion status inside a transaction
      const transactionResult = await prisma.$transaction(async (tx) => {
        const progressRecord = await tx.lessonProgress.upsert({
          where: {
            userId_lessonId: {
              userId,
              lessonId,
            },
          },
          update: {
            isCompleted: true,
            completedAt: new Date(),
          },
          create: {
            userId,
            lessonId,
            isCompleted: true,
            completedAt: new Date(),
          },
        });

        // Calculate course completion
        const totalPublishedLessons = await tx.lesson.count({
          where: {
            module: { courseId },
            publicationStatus: PublicationStatus.PUBLISHED,
          },
        });

        const completedLessonsCount = await tx.lessonProgress.count({
          where: {
            userId,
            isCompleted: true,
            lesson: {
              module: { courseId },
              publicationStatus: PublicationStatus.PUBLISHED,
            },
          },
        });

        const progressPercentage =
          totalPublishedLessons > 0
            ? Math.round((completedLessonsCount / totalPublishedLessons) * 100)
            : 100;

        const isCourseCompleted =
          totalPublishedLessons > 0 && completedLessonsCount >= totalPublishedLessons;

        if (isCourseCompleted && enrollment.status !== EnrollmentStatus.COMPLETED) {
          await tx.enrollment.update({
            where: { id: enrollment.id },
            data: {
              status: EnrollmentStatus.COMPLETED,
              completedAt: new Date(),
            },
          });
        }

        return {
          progressRecord,
          totalPublishedLessons,
          completedLessonsCount,
          progressPercentage,
          isCourseCompleted,
        };
      });

      logger.info('Lesson completed', {
        userId,
        courseId,
        lessonId,
        progressPercentage: transactionResult.progressPercentage,
      });

      ApiResponse.success(
        res,
        {
          lessonProgress: transactionResult.progressRecord,
          courseId,
          lessonId,
          completedLessonsCount: transactionResult.completedLessonsCount,
          totalLessonsCount: transactionResult.totalPublishedLessons,
          progressPercentage: transactionResult.progressPercentage,
          isCourseCompleted: transactionResult.isCourseCompleted,
        },
        'Lesson marked as completed'
      );
    } catch (err) {
      next(err);
    }
  },
};
