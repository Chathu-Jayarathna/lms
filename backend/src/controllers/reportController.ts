import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { AttemptStatus, EnrollmentStatus } from '@prisma/client';

export const reportController = {
  // -------------------------------------------------------------
  // 1. Enrollment Report (Filterable by Course, Programme, Status)
  // -------------------------------------------------------------

  async getEnrollmentReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
      const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '20', 10)));
      const courseId = req.query.courseId as string | undefined;
      const programmeId = req.query.programmeId as string | undefined;
      const status = req.query.status as EnrollmentStatus | undefined;
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;

      const whereClause: any = {};

      if (courseId) {
        whereClause.courseId = courseId;
      }
      if (programmeId) {
        whereClause.course = { programmeId };
      }
      if (status) {
        whereClause.status = status;
      }
      if (startDate || endDate) {
        whereClause.enrolledAt = {};
        if (startDate) whereClause.enrolledAt.gte = new Date(startDate);
        if (endDate) whereClause.enrolledAt.lte = new Date(endDate);
      }

      // Count total matching and status distribution
      const [totalCount, activeCount, completedCount, droppedCount] = await Promise.all([
        prisma.enrollment.count({ where: whereClause }),
        prisma.enrollment.count({ where: { ...whereClause, status: EnrollmentStatus.ACTIVE } }),
        prisma.enrollment.count({ where: { ...whereClause, status: EnrollmentStatus.COMPLETED } }),
        prisma.enrollment.count({ where: { ...whereClause, status: EnrollmentStatus.DROPPED } }),
      ]);

      const enrollments = await prisma.enrollment.findMany({
        where: whereClause,
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
          course: {
            select: {
              id: true,
              title: true,
              programmeId: true,
              programme: {
                select: { id: true, title: true },
              },
            },
          },
        },
        orderBy: { enrolledAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      });

      const items = enrollments.map((e) => ({
        id: e.id,
        enrolledAt: e.enrolledAt,
        status: e.status,
        completedAt: e.completedAt,
        student: {
          id: e.user.id,
          name: e.user.name,
          email: e.user.email,
        },
        course: {
          id: e.course.id,
          title: e.course.title,
          programmeId: e.course.programmeId,
          programmeTitle: e.course.programme?.title ?? null,
        },
      }));

      ApiResponse.success(res, {
        summary: {
          totalCount,
          statusBreakdown: {
            ACTIVE: activeCount,
            COMPLETED: completedCount,
            DROPPED: droppedCount,
          },
        },
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit) || 1,
        },
        items,
      });
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 2. Completion Report (Filterable by Course, Programme, Dates)
  // -------------------------------------------------------------

  async getCompletionReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
      const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '20', 10)));
      const courseId = req.query.courseId as string | undefined;
      const programmeId = req.query.programmeId as string | undefined;
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;

      const whereClause: any = {
        status: EnrollmentStatus.COMPLETED,
        completedAt: { not: null },
      };

      if (courseId) {
        whereClause.courseId = courseId;
      }
      if (programmeId) {
        whereClause.course = { programmeId };
      }
      if (startDate || endDate) {
        whereClause.completedAt = { not: null };
        if (startDate) whereClause.completedAt.gte = new Date(startDate);
        if (endDate) whereClause.completedAt.lte = new Date(endDate);
      }

      const totalCount = await prisma.enrollment.count({ where: whereClause });

      const completions = await prisma.enrollment.findMany({
        where: whereClause,
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
          course: {
            select: {
              id: true,
              title: true,
              programmeId: true,
              programme: {
                select: { id: true, title: true },
              },
            },
          },
        },
        orderBy: { completedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      });

      // Calculate days to complete for items
      const items = completions.map((c) => {
        const days =
          c.completedAt && c.enrolledAt
            ? Math.max(
                0,
                Math.round(
                  (c.completedAt.getTime() - c.enrolledAt.getTime()) / (1000 * 60 * 60 * 24)
                )
              )
            : 0;

        return {
          enrollmentId: c.id,
          enrolledAt: c.enrolledAt,
          completedAt: c.completedAt,
          daysToComplete: days,
          student: {
            id: c.user.id,
            name: c.user.name,
            email: c.user.email,
          },
          course: {
            id: c.course.id,
            title: c.course.title,
            programmeTitle: c.course.programme?.title ?? null,
          },
        };
      });

      const averageDaysToComplete =
        items.length > 0
          ? Math.round(items.reduce((sum, i) => sum + i.daysToComplete, 0) / items.length)
          : 0;

      ApiResponse.success(res, {
        summary: {
          totalCompletions: totalCount,
          averageDaysToComplete,
        },
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit) || 1,
        },
        items,
      });
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 3. Assessment Report (Filterable by Quiz, Course, Status)
  // -------------------------------------------------------------

  async getAssessmentReport(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
      const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '20', 10)));
      const courseId = req.query.courseId as string | undefined;
      const quizId = req.query.quizId as string | undefined;
      const status = req.query.status as AttemptStatus | undefined;
      const startDate = req.query.startDate as string | undefined;
      const endDate = req.query.endDate as string | undefined;

      const whereClause: any = {};

      if (quizId) {
        whereClause.quizId = quizId;
      }
      if (courseId) {
        whereClause.quiz = { courseId };
      }
      if (status) {
        whereClause.status = status;
      } else {
        // By default show evaluated or timed out
        whereClause.status = { in: [AttemptStatus.EVALUATED, AttemptStatus.TIMED_OUT] };
      }
      if (startDate || endDate) {
        whereClause.submittedAt = { not: null };
        if (startDate) whereClause.submittedAt.gte = new Date(startDate);
        if (endDate) whereClause.submittedAt.lte = new Date(endDate);
      }

      const totalCount = await prisma.quizAttempt.count({ where: whereClause });

      // Aggregate score statistics across matching attempts
      const matchingAttempts = await prisma.quizAttempt.findMany({
        where: whereClause,
        select: { percentage: true, status: true },
      });

      const evaluatedList = matchingAttempts.filter((a) => a.status === AttemptStatus.EVALUATED);
      const evaluatedCount = evaluatedList.length;
      const averageScore =
        evaluatedCount > 0
          ? Math.round(
              (evaluatedList.reduce((sum, a) => sum + a.percentage, 0) / evaluatedCount) * 10
            ) / 10
          : 0;

      const passedCount = evaluatedList.filter((a) => a.percentage >= 70).length;
      const passRate =
        evaluatedCount > 0 ? Math.round((passedCount / evaluatedCount) * 100) : 0;

      const attempts = await prisma.quizAttempt.findMany({
        where: whereClause,
        include: {
          student: {
            select: { id: true, name: true, email: true },
          },
          quiz: {
            select: {
              id: true,
              title: true,
              course: {
                select: { id: true, title: true },
              },
            },
          },
        },
        orderBy: { submittedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      });

      const items = attempts.map((a) => ({
        attemptId: a.id,
        quizId: a.quiz.id,
        quizTitle: a.quiz.title,
        courseId: a.quiz.course.id,
        courseTitle: a.quiz.course.title,
        attemptNumber: a.attemptNumber,
        status: a.status,
        score: a.score,
        maxScore: a.maxScore,
        percentage: a.percentage,
        isPassed: a.percentage >= 70,
        startedAt: a.startedAt,
        submittedAt: a.submittedAt,
        student: {
          id: a.student.id,
          name: a.student.name,
          email: a.student.email,
        },
      }));

      ApiResponse.success(res, {
        summary: {
          totalAttempts: totalCount,
          evaluatedCount,
          averageScore,
          passedCount,
          passRate,
        },
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit) || 1,
        },
        items,
      });
    } catch (err) {
      next(err);
    }
  },
};
