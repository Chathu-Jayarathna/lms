import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { AttemptStatus, EnrollmentStatus } from '@prisma/client';

/**
 * Neutralizes spreadsheet formula injection (CSV injection) by prefixing
 * dangerous formula-initiating characters (=, +, -, @, \t, \r) with a single quote.
 */
export function sanitizeCsvField(val: unknown): string {
  if (val === null || val === undefined) return '""';
  let str = String(val).trim();
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Parses start and end dates with robust timezone and boundary handling.
 * If endDate is formatted as YYYY-MM-DD, expands boundary to end-of-day (23:59:59.999Z).
 */
export function parseDateRange(startDate?: string, endDate?: string): { gte?: Date; lte?: Date } | undefined {
  const range: { gte?: Date; lte?: Date } = {};
  if (startDate) {
    const s = new Date(startDate);
    if (!isNaN(s.getTime())) {
      range.gte = s;
    }
  }
  if (endDate) {
    const e = new Date(endDate);
    if (!isNaN(e.getTime())) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(endDate.trim())) {
        e.setUTCHours(23, 59, 59, 999);
      }
      range.lte = e;
    }
  }
  return Object.keys(range).length > 0 ? range : undefined;
}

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
      const isCsv = req.query.format === 'csv' || req.path.includes('/export');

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

      const dateRange = parseDateRange(startDate, endDate);
      if (dateRange) {
        whereClause.enrolledAt = dateRange;
      }

      // Handle CSV Export
      if (isCsv) {
        const allEnrollments = await prisma.enrollment.findMany({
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
          take: 5000,
        });

        const headers = ['Student Name', 'Student Email', 'Course', 'Programme', 'Status', 'Enrolled Date', 'Completed Date'];
        const rows = allEnrollments.map((e) => [
          sanitizeCsvField(e.user?.name || 'N/A'),
          sanitizeCsvField(e.user?.email || 'N/A'),
          sanitizeCsvField(e.course?.title || 'N/A'),
          sanitizeCsvField(e.course?.programme?.title || 'N/A'),
          sanitizeCsvField(e.status),
          sanitizeCsvField(e.enrolledAt ? e.enrolledAt.toISOString() : 'N/A'),
          sanitizeCsvField(e.completedAt ? e.completedAt.toISOString() : 'N/A'),
        ]);

        const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="enrollment_report.csv"');
        res.status(200).send(csvContent);
        return;
      }

      // Count total matching and status distribution using single DB GROUP BY when available
      let totalCount = 0;
      let activeCount = 0;
      let completedCount = 0;
      let droppedCount = 0;

      if (typeof prisma.enrollment.groupBy === 'function') {
        const grouped = await prisma.enrollment.groupBy({
          by: ['status'],
          where: whereClause,
          _count: { _all: true },
        });
        for (const row of grouped) {
          const cnt = row._count._all;
          totalCount += cnt;
          if (row.status === EnrollmentStatus.ACTIVE) activeCount = cnt;
          else if (row.status === EnrollmentStatus.COMPLETED) completedCount = cnt;
          else if (row.status === EnrollmentStatus.DROPPED) droppedCount = cnt;
        }
      } else {
        [totalCount, activeCount, completedCount, droppedCount] = await Promise.all([
          prisma.enrollment.count({ where: whereClause }),
          prisma.enrollment.count({ where: { ...whereClause, status: EnrollmentStatus.ACTIVE } }),
          prisma.enrollment.count({ where: { ...whereClause, status: EnrollmentStatus.COMPLETED } }),
          prisma.enrollment.count({ where: { ...whereClause, status: EnrollmentStatus.DROPPED } }),
        ]);
      }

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
          totalCount,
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
      const isCsv = req.query.format === 'csv' || req.path.includes('/export');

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

      const dateRange = parseDateRange(startDate, endDate);
      if (dateRange) {
        whereClause.completedAt = dateRange;
      }

      // Handle CSV Export
      if (isCsv) {
        const allCompletions = await prisma.enrollment.findMany({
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
          take: 5000,
        });

        const headers = ['Student Name', 'Student Email', 'Course', 'Programme', 'Days to Complete', 'Enrolled Date', 'Completed Date'];
        const rows = allCompletions.map((c) => {
          const days =
            c.completedAt && c.enrolledAt
              ? Math.max(
                  0,
                  Math.round(
                    (c.completedAt.getTime() - c.enrolledAt.getTime()) / (1000 * 60 * 60 * 24)
                  )
                )
              : 0;

          return [
            sanitizeCsvField(c.user?.name || 'N/A'),
            sanitizeCsvField(c.user?.email || 'N/A'),
            sanitizeCsvField(c.course?.title || 'N/A'),
            sanitizeCsvField(c.course?.programme?.title || 'N/A'),
            sanitizeCsvField(days),
            sanitizeCsvField(c.enrolledAt ? c.enrolledAt.toISOString() : 'N/A'),
            sanitizeCsvField(c.completedAt ? c.completedAt.toISOString() : 'N/A'),
          ];
        });

        const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="completion_report.csv"');
        res.status(200).send(csvContent);
        return;
      }

      const totalEnrollmentsWhere: any = {};
      if (courseId) totalEnrollmentsWhere.courseId = courseId;
      if (programmeId) totalEnrollmentsWhere.course = { programmeId };

      const [totalCount, totalEnrollmentsCount, completions] = await Promise.all([
        prisma.enrollment.count({ where: whereClause }),
        prisma.enrollment.count({ where: totalEnrollmentsWhere }),
        prisma.enrollment.findMany({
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
        }),
      ]);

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

      const globalCompletionRate =
        totalEnrollmentsCount > 0
          ? Math.round((totalCount / totalEnrollmentsCount) * 100)
          : 0;

      ApiResponse.success(res, {
        summary: {
          totalCompletions: totalCount,
          totalEnrollments: totalEnrollmentsCount,
          globalCompletionRate,
          averageDaysToComplete,
        },
        pagination: {
          page,
          limit,
          total: totalCount,
          totalCount,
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
      const isCsv = req.query.format === 'csv' || req.path.includes('/export');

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

      const dateRange = parseDateRange(startDate, endDate);
      if (dateRange) {
        whereClause.submittedAt = dateRange;
      }

      // Handle CSV Export
      if (isCsv) {
        const allAttempts = await prisma.quizAttempt.findMany({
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
          take: 5000,
        });

        const headers = [
          'Student Name',
          'Student Email',
          'Quiz',
          'Course',
          'Attempt Number',
          'Score',
          'Max Score',
          'Percentage',
          'Status',
          'Result',
          'Submitted Date',
        ];

        const rows = allAttempts.map((a) => [
          sanitizeCsvField(a.student?.name || 'N/A'),
          sanitizeCsvField(a.student?.email || 'N/A'),
          sanitizeCsvField(a.quiz?.title || 'N/A'),
          sanitizeCsvField(a.quiz?.course?.title || 'N/A'),
          sanitizeCsvField(a.attemptNumber),
          sanitizeCsvField(a.score),
          sanitizeCsvField(a.maxScore),
          sanitizeCsvField(`${a.percentage}%`),
          sanitizeCsvField(a.status),
          sanitizeCsvField(a.percentage >= 70 ? 'PASSED' : 'FAILED'),
          sanitizeCsvField(a.submittedAt ? a.submittedAt.toISOString() : 'N/A'),
        ]);

        const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="assessment_report.csv"');
        res.status(200).send(csvContent);
        return;
      }

      const evaluatedWhere = { ...whereClause, status: AttemptStatus.EVALUATED };

      let totalCount = 0;
      let evaluatedCount = 0;
      let averageScore = 0;
      let passedCount = 0;

      if (typeof prisma.quizAttempt.aggregate === 'function') {
        const [totalCnt, evalAgg, passedCnt] = await Promise.all([
          prisma.quizAttempt.count({ where: whereClause }),
          prisma.quizAttempt.aggregate({
            where: evaluatedWhere,
            _count: { _all: true },
            _avg: { percentage: true },
          }),
          prisma.quizAttempt.count({
            where: { ...evaluatedWhere, percentage: { gte: 70 } },
          }),
        ]);
        totalCount = totalCnt;
        evaluatedCount = evalAgg._count._all;
        averageScore =
          evaluatedCount > 0 && evalAgg._avg.percentage !== null
            ? Math.round(evalAgg._avg.percentage * 10) / 10
            : 0;
        passedCount = passedCnt;
      } else {
        totalCount = await prisma.quizAttempt.count({ where: whereClause });
        const matchingAttempts = await prisma.quizAttempt.findMany({
          where: whereClause,
          select: { percentage: true, status: true },
        });
        const evaluatedList = matchingAttempts.filter((a) => a.status === AttemptStatus.EVALUATED);
        evaluatedCount = evaluatedList.length;
        averageScore =
          evaluatedCount > 0
            ? Math.round(
                (evaluatedList.reduce((sum, a) => sum + a.percentage, 0) / evaluatedCount) * 10
              ) / 10
            : 0;
        passedCount = evaluatedList.filter((a) => a.percentage >= 70).length;
      }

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
          totalCount,
          totalPages: Math.ceil(totalCount / limit) || 1,
        },
        items,
      });
    } catch (err) {
      next(err);
    }
  },
};
