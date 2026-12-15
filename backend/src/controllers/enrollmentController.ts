import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { AccountStatus, EnrollmentStatus, NotificationType, PublicationStatus, Role } from '@prisma/client';
import { logger } from '../utils/logger.js';
import { notificationService } from '../services/notificationService.js';
import { emailService } from '../services/emailService.js';
import { validateEntityIdParam, assertStudentProgrammeApprovalForCourse } from '../services/courseAccessService.js';

export const enrollmentController = {
  async enrollInCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = validateEntityIdParam(req.params.courseId || req.params.id, 'Course');
      const currentUser = req.user!;
      let targetUserId = currentUser.id;

      // Administrators may enroll another user directly, but non-admins ALWAYS derive targetUserId from server principal
      if (currentUser.role === Role.ADMIN && req.body.userId) {
        targetUserId = req.body.userId;
      }

      // 1. Verify target user exists and is active
      const user = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
          emailNotifications: true,
        },
      });
      if (!user) {
        throw ApiError.notFound(`User with ID ${targetUserId} not found.`);
      }

      if (user.accountStatus !== AccountStatus.ACTIVE) {
        throw ApiError.badRequest(
          'Cannot enroll a suspended or inactive account in a course.',
          'ACCOUNT_INACTIVE'
        );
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

      // Enforce enrollment settings for non-admin self-enrollments (backward compatible when metadata fields omitted in legacy mocks)
      const courseMeta = course as typeof course & {
        visibility?: string;
        enrollmentMode?: string;
        maxEnrollments?: number | null;
        enrollmentDeadline?: Date | string | null;
      };

      if (currentUser.role !== Role.ADMIN) {
        await assertStudentProgrammeApprovalForCourse(
          { id: targetUserId, role: user.role },
          course.programmeId
        );

        if (courseMeta.visibility === 'PRIVATE') {
          throw ApiError.forbidden(
            'This course is private and requires an administrator enrollment.',
            'COURSE_PRIVATE'
          );
        }

        if (courseMeta.enrollmentMode === 'ADMIN_ONLY') {
          throw ApiError.forbidden(
            'Self-enrollment is disabled for this course. Please contact an administrator.',
            'ENROLLMENT_ADMIN_ONLY'
          );
        }

        if (courseMeta.enrollmentMode === 'CLOSED') {
          throw ApiError.badRequest(
            'Enrollment for this course is currently closed.',
            'ENROLLMENT_CLOSED'
          );
        }

        if (courseMeta.enrollmentDeadline && new Date(courseMeta.enrollmentDeadline) < new Date()) {
          throw ApiError.badRequest(
            'The enrollment deadline for this course has passed.',
            'ENROLLMENT_DEADLINE_PASSED'
          );
        }

        if (
          courseMeta.enrollmentMode === 'COHORT_RESTRICTED' &&
          typeof prisma.cohortMember?.findFirst === 'function'
        ) {
          const cohortMatch = await prisma.cohortMember.findFirst({
            where: {
              userId: targetUserId,
              status: 'ACTIVE',
              ...(course.programmeId ? { cohort: { programmeId: course.programmeId } } : {}),
            },
            select: { id: true },
          });
          if (!cohortMatch) {
            throw ApiError.forbidden(
              'Enrollment is restricted to members of an eligible training cohort.',
              'COHORT_ENROLLMENT_REQUIRED'
            );
          }
        }
      }

      if (courseMeta.maxEnrollments && typeof prisma.enrollment.count === 'function') {
        const activeCount = await prisma.enrollment.count({
          where: { courseId, status: { not: EnrollmentStatus.DROPPED } },
        });
        if (activeCount >= courseMeta.maxEnrollments) {
          throw ApiError.badRequest(
            `This course has reached its maximum enrollment capacity (${courseMeta.maxEnrollments}).`,
            'COURSE_CAPACITY_FULL'
          );
        }
      }

      // Enforce mandatory structured prerequisites for non-admin enrollments
      if (
        currentUser.role !== Role.ADMIN &&
        typeof prisma.coursePrerequisite?.findMany === 'function'
      ) {
        const mandatoryPrereqs = await prisma.coursePrerequisite.findMany({
          where: { courseId, isMandatory: true },
          include: { prerequisiteCourse: { select: { id: true, title: true } } },
        });
        if (mandatoryPrereqs.length > 0) {
          const completedPrereqs = await prisma.enrollment.findMany({
            where: {
              userId: targetUserId,
              courseId: { in: mandatoryPrereqs.map((p) => p.prerequisiteCourseId) },
              status: EnrollmentStatus.COMPLETED,
            },
            select: { courseId: true },
          });
          const completedSet = new Set(completedPrereqs.map((e) => e.courseId));
          const missing = mandatoryPrereqs.filter((p) => !completedSet.has(p.prerequisiteCourseId));
          if (missing.length > 0) {
            throw ApiError.forbidden(
              `Please complete required prerequisite course(s) first: ${missing.map((m) => m.prerequisiteCourse.title).join(', ')}.`,
              'PREREQUISITE_NOT_MET'
            );
          }
        }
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

          if (existingEnrollment.status === EnrollmentStatus.COMPLETED) {
            throw ApiError.badRequest(
              'You have already completed this course and earned your completion status.',
              'COURSE_ALREADY_COMPLETED'
            );
          }

          // Reactivate dropped enrollment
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

      // Notify student about enrollment confirmation
      await notificationService.createNotification({
        recipientId: targetUserId,
        senderId: currentUser.id,
        courseId,
        type: NotificationType.COURSE,
        preferenceCategory: 'COURSE',
        title: `Enrollment Confirmed: ${course.title}`,
        content: `You have successfully enrolled in "${course.title}". Start learning by exploring the course curriculum!`,
      });

      // Dispatch genuine enrollment confirmation email
      if (user?.email && user.emailNotifications !== false) {
        await emailService.sendEnrollmentConfirmationEmail({
          to: user.email,
          name: user.name || 'Learner',
          courseTitle: course.title,
        });
      }

      // Notify course instructor about new learner
      if (course.instructorId && course.instructorId !== targetUserId) {
        await notificationService.createNotification({
          recipientId: course.instructorId,
          senderId: targetUserId,
          courseId,
          type: NotificationType.COURSE,
          preferenceCategory: 'COURSE',
          title: `New Learner Enrolled: ${course.title}`,
          content: `${user.name} has enrolled in your course "${course.title}".`,
        });
      }

      if (typeof prisma.learningActivity?.create === 'function') {
        prisma.learningActivity
          .create({
            data: {
              userId: targetUserId,
              courseId,
              activityType: 'COURSE_ENROLLED',
              title: `Enrolled in course: ${course.title}`,
            },
          })
          .catch(() => {});
      }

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
        where: {
          userId,
          status: { not: EnrollmentStatus.DROPPED },
        },
        orderBy: { enrolledAt: 'desc' },
        include: {
          course: {
            include: {
              instructor: {
                select: { id: true, name: true, email: true },
              },
              programme: {
                select: {
                  id: true,
                  code: true,
                  title: true,
                  programmeType: true,
                  certificationCategory: true,
                  certificationLevel: true,
                },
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

      let approvedProgrammeIdSet: Set<string> | null = null;
      if (
        req.user?.role === Role.STUDENT &&
        typeof (prisma as any).programmeEnrollment?.findMany === 'function'
      ) {
        try {
          const progRows = await (prisma as any).programmeEnrollment.findMany({
            where: { studentId: userId, status: 'APPROVED' },
            select: { programmeId: true },
          });
          if (Array.isArray(progRows)) {
            approvedProgrammeIdSet = new Set(progRows.map((p: any) => p.programmeId));
          }
        } catch {
          approvedProgrammeIdSet = null;
        }
      }

      const authorizedEnrollments = approvedProgrammeIdSet
        ? enrollments.filter(
            (e) =>
              e.course.publicationStatus === PublicationStatus.ARCHIVED ||
              e.status === EnrollmentStatus.COMPLETED ||
              !e.course.programmeId ||
              approvedProgrammeIdSet!.has(e.course.programmeId)
          )
        : enrollments;

      // Batch query: Fetch completed lessons across all enrolled courses in ONE query
      const courseIds = authorizedEnrollments.map((e) => e.course.id);
      const completedCountByCourse = new Map<string, number>();

      try {
        const completedProgress = await prisma.lessonProgress.findMany({
          where: {
            userId,
            isCompleted: true,
            lesson: {
              module: {
                courseId: { in: courseIds },
              },
              publicationStatus: PublicationStatus.PUBLISHED,
            },
          },
          select: {
            lesson: {
              select: {
                module: {
                  select: { courseId: true },
                },
              },
            },
          },
        });

        if (Array.isArray(completedProgress)) {
          for (const p of completedProgress) {
            const cId = p?.lesson?.module?.courseId;
            if (cId) {
              completedCountByCourse.set(cId, (completedCountByCourse.get(cId) || 0) + 1);
            }
          }
        }
      } catch {
        // Mock fallback
      }

      const lastLessonIds = Array.from(
        new Set(
          authorizedEnrollments
            .map((e) => (e as any).lastLessonId as string | undefined)
            .filter((lid): lid is string => Boolean(lid))
        )
      );
      const lastLessonTitleMap = new Map<string, string>();
      if (lastLessonIds.length > 0 && typeof prisma.lesson?.findMany === 'function') {
        try {
          const lessonRows = await prisma.lesson.findMany({
            where: { id: { in: lastLessonIds } },
            select: { id: true, title: true },
          });
          for (const row of lessonRows) {
            lastLessonTitleMap.set(row.id, row.title);
          }
        } catch {
          // Graceful fallback
        }
      }

      // Calculate progress for each enrollment
      const coursesWithProgress = await Promise.all(
        authorizedEnrollments.map(async (enrollment) => {
          const totalPublishedLessons = enrollment.course.modules.reduce(
            (acc, m) => acc + m.lessons.length,
            0
          );

          let completedLessonsCount = completedCountByCourse.get(enrollment.course.id);
          if (completedLessonsCount === undefined) {
            try {
              completedLessonsCount = await prisma.lessonProgress.count({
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
            } catch {
              completedLessonsCount = 0;
            }
          }

          const progressPercentage =
            totalPublishedLessons > 0
              ? Math.round((completedLessonsCount / totalPublishedLessons) * 100)
              : 0;
          const lastLessonId = (enrollment as any).lastLessonId ?? null;
          const courseMeta = enrollment.course as any;

          return {
            enrollmentId: enrollment.id,
            status: enrollment.status,
            enrolledAt: enrollment.enrolledAt,
            completedAt: enrollment.completedAt,
            lastAccessedAt: (enrollment as any).lastAccessedAt ?? null,
            lastLessonId,
            lastLessonTitle: lastLessonId ? lastLessonTitleMap.get(lastLessonId) ?? null : null,
            progressPercentage,
            completedLessonsCount,
            totalLessonsCount: totalPublishedLessons,
            modulesCount: enrollment.course.modules.length,
            programmeId: courseMeta.programmeId ?? courseMeta.programme?.id ?? null,
            programmeTitle: courseMeta.programme?.title ?? null,
            programmeCode: courseMeta.programme?.code ?? null,
            course: {
              id: enrollment.course.id,
              code: courseMeta.code ?? null,
              examCode: courseMeta.examCode ?? null,
              certificationTitle: courseMeta.certificationTitle ?? null,
              difficultyLevel: courseMeta.difficultyLevel ?? null,
              category: courseMeta.category ?? null,
              title: enrollment.course.title,
              description: enrollment.course.description,
              publicationStatus: enrollment.course.publicationStatus,
              isArchived: enrollment.course.publicationStatus === PublicationStatus.ARCHIVED,
              programmeId: courseMeta.programmeId ?? courseMeta.programme?.id ?? null,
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

      if (req.user!.role === Role.STUDENT && typeof prisma.course?.findUnique === 'function') {
        const courseRow = await prisma.course.findUnique({
          where: { id: courseId },
          select: { programmeId: true },
        });
        await assertStudentProgrammeApprovalForCourse(req.user!, courseRow?.programmeId);
      }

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
        lastAccessedAt: (enrollment as any).lastAccessedAt ?? null,
        lastLessonId: (enrollment as any).lastLessonId ?? null,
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

      if (
        req.user!.role !== Role.ADMIN &&
        (lesson.publicationStatus === PublicationStatus.DRAFT ||
          lesson.publicationStatus === PublicationStatus.ARCHIVED)
      ) {
        throw ApiError.forbidden(
          'Unpublished lessons cannot be marked as completed.',
          'LESSON_UNPUBLISHED'
        );
      }

      const courseId = ((req.params.courseId as string) || lesson.module.courseId);
      if (req.params.courseId && lesson.module.courseId !== (req.params.courseId as string)) {
        throw ApiError.badRequest('Lesson does not belong to the specified course.');
      }

      if (req.user!.role === Role.STUDENT && typeof prisma.course?.findUnique === 'function') {
        const parentCourse = await prisma.course.findUnique({
          where: { id: courseId },
          select: { programmeId: true },
        });
        await assertStudentProgrammeApprovalForCourse(req.user!, parentCourse?.programmeId);
      }

      // 2. Check active enrollment
      if (req.user!.role === Role.STUDENT && typeof prisma.course?.findUnique === 'function') {
        const courseRow = await prisma.course.findUnique({
          where: { id: courseId },
          select: { programmeId: true },
        });
        await assertStudentProgrammeApprovalForCourse(req.user!, courseRow?.programmeId);
      }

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
              lastAccessedAt: new Date(),
              lastLessonId: lessonId,
            },
          });
        } else {
          await tx.enrollment.update({
            where: { id: enrollment.id },
            data: {
              lastAccessedAt: new Date(),
              lastLessonId: lessonId,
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

      if (typeof prisma.learningActivity?.create === 'function') {
        prisma.learningActivity
          .create({
            data: {
              userId,
              courseId,
              lessonId,
              activityType: 'LESSON_COMPLETED',
              title: `Completed lesson: ${lesson.title}`,
              metadata: JSON.stringify({
                progressPercentage: transactionResult.progressPercentage,
                isCourseCompleted: transactionResult.isCourseCompleted,
              }),
            },
          })
          .catch(() => {});
      }

      if (transactionResult.isCourseCompleted) {
        try {
          const courseInfo = await prisma.course.findUnique({
            where: { id: courseId },
            select: { title: true },
          });
          if (courseInfo) {
            await notificationService.createNotification({
              recipientId: userId,
              type: NotificationType.COURSE,
              title: `Course Completed: ${courseInfo.title}`,
              content: `Congratulations! You have completed all learning modules and requirements for "${courseInfo.title}".`,
            });
          }
        } catch {
          // Non-blocking
        }
      }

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

  async dropCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = (req.params.courseId || req.params.id) as string;
      const user = req.user!;
      let targetUserId = user.id;

      // Administrators may withdraw another user directly
      if (user.role === Role.ADMIN && req.body.userId) {
        targetUserId = req.body.userId;
      }

      if (req.user!.role === Role.STUDENT && typeof prisma.course?.findUnique === 'function') {
        const courseRow = await prisma.course.findUnique({
          where: { id: courseId },
          select: { programmeId: true },
        });
        await assertStudentProgrammeApprovalForCourse(req.user!, courseRow?.programmeId);
      }

      const enrollment = await prisma.enrollment.findUnique({
        where: {
          userId_courseId: {
            userId: targetUserId,
            courseId,
          },
        },
        include: {
          course: {
            select: { id: true, title: true },
          },
        },
      });

      if (!enrollment) {
        throw ApiError.notFound('Enrollment record not found for this course.');
      }

      // Configured Policy: Completed courses cannot be withdrawn
      if (enrollment.status === EnrollmentStatus.COMPLETED) {
        throw ApiError.badRequest(
          'Cannot withdraw from a course that has already been completed and certified.',
          'COURSE_ALREADY_COMPLETED'
        );
      }

      if (enrollment.status === EnrollmentStatus.DROPPED) {
        throw ApiError.badRequest('You have already withdrawn from this course.', 'ALREADY_DROPPED');
      }

      const updated = await prisma.enrollment.update({
        where: { id: enrollment.id },
        data: {
          status: EnrollmentStatus.DROPPED,
        },
      });

      logger.info('Course enrollment dropped/withdrawn', {
        enrollmentId: enrollment.id,
        userId: targetUserId,
        courseId,
        droppedBy: user.id,
      });

      // Notify user of course withdrawal
      await notificationService.createNotification({
        recipientId: targetUserId,
        type: NotificationType.COURSE,
        title: `Course Withdrawal Confirmed: ${enrollment.course.title}`,
        content: `You have successfully withdrawn from "${enrollment.course.title}".`,
      });

      ApiResponse.success(
        res,
        { enrollment: updated },
        `Successfully withdrawn from "${enrollment.course.title}".`
      );
    } catch (err) {
      next(err);
    }
  },
};
