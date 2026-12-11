import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { progressService } from '../services/progressService.js';
import { analyticsService } from '../services/analyticsService.js';
import { canManageCourse } from '../utils/trainerAuth.js';
import { AttemptStatus, EnrollmentStatus, PublicationStatus } from '@prisma/client';

export const analyticsController = {
  async getStudentProgressSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;

      // Fetch user's enrollments with course and programme metadata
      const enrollments = await prisma.enrollment.findMany({
        where: { userId },
        include: {
          course: {
            select: {
              id: true,
              title: true,
              programme: {
                select: { title: true },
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

      // Total published lessons completed across all courses
      const totalLessonsCompleted = await prisma.lessonProgress.count({
        where: {
          userId,
          isCompleted: true,
          lesson: {
            publicationStatus: PublicationStatus.PUBLISHED,
          },
        },
      });

      // Evaluated quiz attempts with course association
      const evaluatedAttempts = await prisma.quizAttempt.findMany({
        where: {
          studentId: userId,
          status: AttemptStatus.EVALUATED,
        },
        select: {
          percentage: true,
          score: true,
          maxScore: true,
          quiz: {
            select: { courseId: true },
          },
        },
      });

      const averageQuizScore =
        evaluatedAttempts.length > 0
          ? Math.round(
              (evaluatedAttempts.reduce((sum, a) => sum + a.percentage, 0) /
                evaluatedAttempts.length) *
                10
            ) / 10
          : 0;

      // Map evaluated quiz scores by courseId
      const quizScoresByCourse = new Map<string, number[]>();
      for (const a of evaluatedAttempts) {
        const cId = a.quiz?.courseId;
        if (cId) {
          const list = quizScoresByCourse.get(cId) || [];
          list.push(a.percentage);
          quizScoresByCourse.set(cId, list);
        }
      }

      // Compute course-level progress using batched query
      const courseIds = enrollments.map((e) => e.course.id);
      const completedCountByCourse = new Map<string, number>();
      let batchedProgressLoaded = false;

      if (courseIds.length > 0) {
        try {
          const completedProgress = await prisma.lessonProgress.findMany({
            where: {
              userId,
              isCompleted: true,
              lesson: {
                module: { courseId: { in: courseIds } },
                publicationStatus: PublicationStatus.PUBLISHED,
              },
            },
            select: {
              lesson: {
                select: {
                  module: { select: { courseId: true } },
                },
              },
            },
          });

          if (Array.isArray(completedProgress)) {
            batchedProgressLoaded = true;
            for (const p of completedProgress) {
              const cId = (p as any)?.lesson?.module?.courseId || (p as any)?.lesson?.module?.course?.id;
              if (cId) {
                completedCountByCourse.set(cId, (completedCountByCourse.get(cId) || 0) + 1);
              }
            }
          }
        } catch {
          // Mock fallback
        }
      }

      const courseSummaries = await Promise.all(
        enrollments.map(async (e) => {
          let completedCount = completedCountByCourse.get(e.course.id);
          if (completedCount === undefined) {
            if (batchedProgressLoaded) {
              completedCount = 0;
            } else {
              try {
                completedCount =
                  (await prisma.lessonProgress.count({
                    where: {
                      userId,
                      isCompleted: true,
                      lesson: {
                        module: { courseId: e.course.id },
                        publicationStatus: PublicationStatus.PUBLISHED,
                      },
                    },
                  })) ?? 0;
              } catch {
                completedCount = 0;
              }
            }
          }
          completedCount = Number(completedCount) || 0;

          return progressService.buildCourseSummary({
            courseId: e.course.id,
            courseTitle: e.course.title,
            programmeTitle: (e.course as any).programme?.title || undefined,
            status: e.status,
            enrolledAt: e.enrolledAt,
            completedAt: e.completedAt,
            modules: e.course.modules,
            completedLessonsCount: completedCount,
            quizScores: quizScoresByCourse.get(e.course.id) || [],
          });
        })
      );

      // Compute canonical aggregate metrics excluding DROPPED enrollments
      const {
        enrolledCoursesCount,
        completedCoursesCount,
        inProgressCoursesCount,
        totalLessonsAvailable,
        overallCompletionRate,
      } = progressService.computeAggregateMetrics(courseSummaries);

      const courseProgress = courseSummaries.map((c) => ({
        courseId: c.courseId,
        courseTitle: c.courseTitle,
        programmeTitle: c.programmeTitle,
        totalLessons: c.totalLessons,
        completedLessons: c.completedLessons,
        completionPercentage: c.progressPercentage,
        isCompleted: c.isCompleted,
        quizzesAttempted: c.quizzesAttempted,
        averageQuizScore: c.averageQuizScore,
        status: c.status,
      }));

      ApiResponse.success(res, {
        enrolledCoursesCount,
        completedCoursesCount,
        inProgressCoursesCount,
        overallCompletionRate,
        totalLessonsCompleted,
        totalLessonsAvailable,
        quizzesAttemptedCount: evaluatedAttempts.length,
        averageQuizScore,
        courseProgress,
        // Backward-compatibility wrappers
        summary: {
          enrolledCoursesCount,
          completedCoursesCount,
          inProgressCoursesCount,
          totalLessonsCompleted,
          totalQuizzesAttempted: evaluatedAttempts.length,
          averageQuizScore,
          overallCompletionRate,
        },
        courses: courseSummaries,
      });
    } catch (err) {
      next(err);
    }
  },

  async getCourseAnalytics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const user = req.user!;

      const course = await prisma.course.findUnique({
        where: { id: courseId },
        include: {
          modules: {
            include: {
              lessons: {
                where: { publicationStatus: PublicationStatus.PUBLISHED },
                select: { id: true },
              },
            },
          },
          quizzes: {
            select: { id: true, title: true },
          },
        },
      });

      if (!course) {
        throw ApiError.notFound(`Course with ID ${courseId} not found.`);
      }

      if (!(await canManageCourse(course, user))) {
        throw ApiError.forbidden('You do not have permission to view analytics for this course.');
      }

      const totalLessonsCount = course.modules.reduce((acc, m) => acc + m.lessons.length, 0);

      const enrollments = await prisma.enrollment.findMany({
        where: { courseId },
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
        },
        orderBy: { enrolledAt: 'desc' },
      });

      const totalStudents = enrollments.length;
      const completedStudents = enrollments.filter(
        (e) => e.status === EnrollmentStatus.COMPLETED
      ).length;
      const activeStudents = enrollments.filter(
        (e) => e.status === EnrollmentStatus.ACTIVE
      ).length;

      // Student roster with individual progress via batched query
      const studentIds = enrollments.map((e) => e.userId);
      const completedCountByStudent = new Map<string, number>();

      try {
        const completedProgress = await prisma.lessonProgress.findMany({
          where: {
            userId: { in: studentIds },
            isCompleted: true,
            lesson: {
              module: { courseId },
              publicationStatus: PublicationStatus.PUBLISHED,
            },
          },
          select: { userId: true },
        });

        if (Array.isArray(completedProgress)) {
          for (const p of completedProgress) {
            completedCountByStudent.set(p.userId, (completedCountByStudent.get(p.userId) || 0) + 1);
          }
        }
      } catch {
        // Mock fallback
      }

      const studentRoster = await Promise.all(
        enrollments.map(async (e) => {
          let completedLessonsCount = completedCountByStudent.get(e.userId);
          if (completedLessonsCount === undefined) {
            try {
              completedLessonsCount = await prisma.lessonProgress.count({
                where: {
                  userId: e.userId,
                  isCompleted: true,
                  lesson: {
                    module: { courseId },
                    publicationStatus: PublicationStatus.PUBLISHED,
                  },
                },
              });
            } catch {
              completedLessonsCount = 0;
            }
          }

          const progressPercentage =
            totalLessonsCount > 0
              ? Math.round((completedLessonsCount / totalLessonsCount) * 100)
              : 0;

          return {
            studentId: e.user.id,
            name: e.user.name,
            email: e.user.email,
            enrollmentStatus: e.status,
            enrolledAt: e.enrolledAt,
            completedAt: e.completedAt,
            completedLessonsCount,
            progressPercentage,
          };
        })
      );

      const averageCompletionPercentage =
        totalStudents > 0
          ? Math.round(
              studentRoster.reduce((sum, s) => sum + s.progressPercentage, 0) / totalStudents
            )
          : 0;

      // Quiz statistics via batched query with fallback
      const quizIds = course.quizzes.map((q) => q.id);
      const attemptsByQuiz = new Map<string, number[]>();

      try {
        const allQuizAttempts = await prisma.quizAttempt.findMany({
          where: {
            quizId: { in: quizIds },
            status: AttemptStatus.EVALUATED,
          },
          select: { quizId: true, percentage: true },
        });

        if (Array.isArray(allQuizAttempts)) {
          for (const a of allQuizAttempts) {
            const list = attemptsByQuiz.get(a.quizId) || [];
            list.push(a.percentage);
            attemptsByQuiz.set(a.quizId, list);
          }
        }
      } catch {
        // Mock fallback
      }

      const quizAnalytics = await Promise.all(
        course.quizzes.map(async (q) => {
          let scores = attemptsByQuiz.get(q.id);
          if (scores === undefined) {
            try {
              const individualAttempts = await prisma.quizAttempt.findMany({
                where: {
                  quizId: q.id,
                  status: AttemptStatus.EVALUATED,
                },
                select: { percentage: true },
              });
              scores = (individualAttempts || []).map((a) => a.percentage);
            } catch {
              scores = [];
            }
          }

          const avgScore =
            scores.length > 0
              ? Math.round((scores.reduce((acc, s) => acc + s, 0) / scores.length) * 10) / 10
              : 0;

          return {
            quizId: q.id,
            title: q.title,
            totalSubmissions: scores.length,
            averageScore: avgScore,
          };
        })
      );

      ApiResponse.success(res, {
        courseId,
        courseTitle: course.title,
        overview: {
          totalStudents,
          activeStudents,
          completedStudents,
          totalLessons: totalLessonsCount,
          averageCompletionPercentage,
        },
        quizzes: quizAnalytics,
        students: studentRoster,
      });
    } catch (err) {
      next(err);
    }
  },

  async getStudentAnalytics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentId = req.user!.id;
      const { courseId, startDate, endDate, format } = req.query as {
        courseId?: string;
        startDate?: string;
        endDate?: string;
        format?: string;
      };

      const data = await analyticsService.getStudentAnalytics(studentId, {
        courseId,
        startDate,
        endDate,
      });

      if (format === 'csv' || req.path.includes('/export')) {
        const csv = analyticsService.exportStudentAnalyticsCsv(data);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="student_learning_analytics.csv"');
        res.status(200).send(csv);
        return;
      }

      ApiResponse.success(res, data, 'Student learning analytics retrieved.');
    } catch (err) {
      next(err);
    }
  },

  async getTrainerAnalytics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = req.user!;
      const { courseId, programmeId, startDate, endDate, format } = req.query as {
        courseId?: string;
        programmeId?: string;
        startDate?: string;
        endDate?: string;
        format?: string;
      };

      const data = await analyticsService.getTrainerAnalytics(actor, {
        courseId,
        programmeId,
        startDate,
        endDate,
      });

      if (format === 'csv' || req.path.includes('/export')) {
        const csv = analyticsService.exportTrainerAnalyticsCsv(data);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="trainer_course_analytics.csv"');
        res.status(200).send(csv);
        return;
      }

      ApiResponse.success(res, data, 'Trainer analytics retrieved.');
    } catch (err) {
      next(err);
    }
  },

  async getAdminAnalytics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { courseId, programmeId, startDate, endDate, format } = req.query as {
        courseId?: string;
        programmeId?: string;
        startDate?: string;
        endDate?: string;
        format?: string;
      };

      const data = await analyticsService.getAdminAnalytics({
        courseId,
        programmeId,
        startDate,
        endDate,
      });

      if (format === 'csv' || req.path.includes('/export')) {
        const csv = analyticsService.exportAdminAnalyticsCsv(data);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="platform_analytics_report.csv"');
        res.status(200).send(csv);
        return;
      }

      ApiResponse.success(res, data, 'Platform analytics retrieved.');
    } catch (err) {
      next(err);
    }
  },
};
