import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { AttemptStatus, EnrollmentStatus, PublicationStatus, Role } from '@prisma/client';

export const analyticsController = {
  async getStudentProgressSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId = req.user!.id;

      // Fetch user's enrollments with course metadata
      const enrollments = await prisma.enrollment.findMany({
        where: { userId },
        include: {
          course: {
            select: {
              id: true,
              title: true,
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

      // Total lessons completed across all courses
      const totalLessonsCompleted = await prisma.lessonProgress.count({
        where: {
          userId,
          isCompleted: true,
        },
      });

      // Evaluated quiz attempts
      const evaluatedAttempts = await prisma.quizAttempt.findMany({
        where: {
          studentId: userId,
          status: AttemptStatus.EVALUATED,
        },
        select: {
          percentage: true,
          score: true,
          maxScore: true,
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

      // Compute course-level progress
      const courseSummaries = await Promise.all(
        enrollments.map(async (e) => {
          const totalPublishedLessons = e.course.modules.reduce(
            (acc, m) => acc + m.lessons.length,
            0
          );

          const completedCount = await prisma.lessonProgress.count({
            where: {
              userId,
              isCompleted: true,
              lesson: {
                module: {
                  courseId: e.course.id,
                },
                publicationStatus: PublicationStatus.PUBLISHED,
              },
            },
          });

          const progressPercentage =
            totalPublishedLessons > 0
              ? Math.round((completedCount / totalPublishedLessons) * 100)
              : 0;

          return {
            courseId: e.course.id,
            courseTitle: e.course.title,
            status: e.status,
            enrolledAt: e.enrolledAt,
            completedAt: e.completedAt,
            totalLessons: totalPublishedLessons,
            completedLessons: completedCount,
            progressPercentage,
          };
        })
      );

      const enrolledCoursesCount = enrollments.length;
      const completedCoursesCount = enrollments.filter(
        (e) => e.status === EnrollmentStatus.COMPLETED
      ).length;

      ApiResponse.success(res, {
        summary: {
          enrolledCoursesCount,
          completedCoursesCount,
          inProgressCoursesCount: enrolledCoursesCount - completedCoursesCount,
          totalLessonsCompleted,
          totalQuizzesAttempted: evaluatedAttempts.length,
          averageQuizScore,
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

      if (user.role === Role.INSTRUCTOR && course.instructorId !== user.id) {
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

      // Student roster with individual progress
      const studentRoster = await Promise.all(
        enrollments.map(async (e) => {
          const completedLessonsCount = await prisma.lessonProgress.count({
            where: {
              userId: e.userId,
              isCompleted: true,
              lesson: {
                module: { courseId },
                publicationStatus: PublicationStatus.PUBLISHED,
              },
            },
          });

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

      // Quiz statistics
      const quizAnalytics = await Promise.all(
        course.quizzes.map(async (q) => {
          const attempts = await prisma.quizAttempt.findMany({
            where: {
              quizId: q.id,
              status: AttemptStatus.EVALUATED,
            },
            select: { percentage: true },
          });

          const avgScore =
            attempts.length > 0
              ? Math.round(
                  (attempts.reduce((acc, a) => acc + a.percentage, 0) / attempts.length) * 10
                ) / 10
              : 0;

          return {
            quizId: q.id,
            title: q.title,
            totalSubmissions: attempts.length,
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
};
