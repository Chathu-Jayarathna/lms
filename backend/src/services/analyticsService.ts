import {
  AccountStatus,
  AssignmentStatus,
  AttemptStatus,
  AttendanceStatus,
  CertificateStatus,
  CompetencyStatus,
  EnrollmentStatus,
  LearningGoalStatus,
  PublicationStatus,
  Role,
  SubmissionStatus,
  TrainerApprovalStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/apiError.js';
import { parseDateRange, sanitizeCsvField } from '../controllers/reportController.js';
import { progressService } from './progressService.js';
import { canManageCourse, instructorCourseScopeWhere } from '../utils/trainerAuth.js';

export interface AnalyticsFilterOptions {
  courseId?: string;
  programmeId?: string;
  startDate?: string;
  endDate?: string;
}

function buildDateBuckets(dates: Date[], granularity: 'day' | 'month'): Map<string, number> {
  const counts = new Map<string, number>();
  for (const d of dates) {
    if (!d || isNaN(d.getTime())) continue;
    const key =
      granularity === 'day' ? d.toISOString().slice(0, 10) : d.toISOString().slice(0, 7);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return counts;
}

function resolveTrendGranularity(dateRange?: { gte?: Date; lte?: Date }): 'day' | 'month' {
  if (dateRange?.gte && dateRange?.lte) {
    const diffDays = (dateRange.lte.getTime() - dateRange.gte.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays <= 62) return 'day';
  }
  return 'month';
}

export const analyticsService = {
  /**
   * Comprehensive real-time Student Analytics from PostgreSQL records.
   */
  async getStudentAnalytics(studentId: string, filters: AnalyticsFilterOptions = {}) {
    const dateRange = parseDateRange(filters.startDate, filters.endDate);
    const courseFilter = filters.courseId ? { courseId: filters.courseId } : {};

    const enrollments = await prisma.enrollment.findMany({
      where: {
        userId: studentId,
        ...courseFilter,
      },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            programmeId: true,
            programme: { select: { id: true, title: true } },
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
      orderBy: { enrolledAt: 'desc' },
    });

    const filteredCourseIds = enrollments.map((e) => e.courseId);

    const [
      completedLessonsInRange,
      quizAttempts,
      assignmentSubmissions,
      learningActivities,
      competencyProfiles,
      certificates,
      learningGoals,
    ] = await Promise.all([
      prisma.lessonProgress.findMany({
        where: {
          userId: studentId,
          isCompleted: true,
          ...(dateRange ? { completedAt: dateRange } : {}),
          lesson: {
            publicationStatus: PublicationStatus.PUBLISHED,
            ...(filters.courseId ? { module: { courseId: filters.courseId } } : {}),
          },
        },
        select: {
          completedAt: true,
          lesson: {
            select: {
              module: { select: { courseId: true } },
            },
          },
        },
      }),
      prisma.quizAttempt.findMany({
        where: {
          studentId,
          status: { in: [AttemptStatus.EVALUATED, AttemptStatus.SUBMITTED] },
          ...(dateRange ? { submittedAt: dateRange } : {}),
          ...(filters.courseId ? { quiz: { courseId: filters.courseId } } : {}),
        },
        select: {
          id: true,
          percentage: true,
          score: true,
          maxScore: true,
          status: true,
          submittedAt: true,
          quiz: {
            select: {
              id: true,
              title: true,
              passingPercentage: true,
              courseId: true,
              course: { select: { title: true } },
            },
          },
        },
        orderBy: { submittedAt: 'desc' },
      }),
      prisma.assignmentSubmission.findMany({
        where: {
          studentId,
          ...(dateRange ? { submittedAt: dateRange } : {}),
          ...(filters.courseId ? { assignment: { courseId: filters.courseId } } : {}),
        },
        select: {
          id: true,
          status: true,
          score: true,
          submittedAt: true,
          assignment: {
            select: {
              id: true,
              title: true,
              maxScore: true,
              courseId: true,
              course: { select: { title: true } },
            },
          },
        },
        orderBy: { submittedAt: 'desc' },
      }),
      prisma.learningActivity.findMany({
        where: {
          userId: studentId,
          ...(filters.courseId ? { courseId: filters.courseId } : {}),
          ...(dateRange ? { createdAt: dateRange } : {}),
        },
        select: {
          id: true,
          activityType: true,
          title: true,
          courseId: true,
          createdAt: true,
          course: { select: { title: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      prisma.studentCompetencyProfile.findMany({
        where: { studentId },
        include: {
          competency: { select: { id: true, code: true, name: true, isActive: true } },
        },
        orderBy: { proficiencyScore: 'desc' },
      }),
      prisma.certificate.findMany({
        where: {
          studentId,
          ...(filters.courseId ? { courseId: filters.courseId } : {}),
          ...(dateRange ? { issuedAt: dateRange } : {}),
        },
        select: {
          id: true,
          certificateNumber: true,
          verificationCode: true,
          targetType: true,
          status: true,
          courseTitle: true,
          issuedAt: true,
        },
        orderBy: { issuedAt: 'desc' },
      }),
      prisma.learningGoal.findMany({
        where: {
          studentId,
          ...(filters.courseId ? { targetCourseId: filters.courseId } : {}),
        },
        select: {
          id: true,
          title: true,
          goalType: true,
          status: true,
          targetValue: true,
          completedAt: true,
        },
      }),
    ]);

    // Total cumulative completed lessons per enrolled course (always true curriculum progress)
    const allCompletedForCourses =
      filteredCourseIds.length > 0
        ? await prisma.lessonProgress.findMany({
            where: {
              userId: studentId,
              isCompleted: true,
              lesson: {
                publicationStatus: PublicationStatus.PUBLISHED,
                module: { courseId: { in: filteredCourseIds } },
              },
            },
            select: {
              lesson: { select: { module: { select: { courseId: true } } } },
            },
          })
        : [];

    const completedMap = new Map<string, number>();
    for (const row of allCompletedForCourses) {
      const cId = row.lesson.module.courseId;
      completedMap.set(cId, (completedMap.get(cId) || 0) + 1);
    }

    const quizScoresByCourse = new Map<string, number[]>();
    for (const att of quizAttempts) {
      if (att.status === AttemptStatus.EVALUATED) {
        const list = quizScoresByCourse.get(att.quiz.courseId) || [];
        list.push(att.percentage);
        quizScoresByCourse.set(att.quiz.courseId, list);
      }
    }

    const courseSummaries = enrollments.map((e) =>
      progressService.buildCourseSummary({
        courseId: e.courseId,
        courseTitle: e.course.title,
        programmeTitle: e.course.programme?.title,
        status: e.status,
        enrolledAt: e.enrolledAt,
        completedAt: e.completedAt,
        modules: e.course.modules,
        completedLessonsCount: completedMap.get(e.courseId) || 0,
        quizScores: quizScoresByCourse.get(e.courseId) || [],
      })
    );

    const aggregates = progressService.computeAggregateMetrics(courseSummaries);

    const evaluatedQuizzes = quizAttempts.filter((a) => a.status === AttemptStatus.EVALUATED);
    const quizPassedCount = evaluatedQuizzes.filter(
      (a) => a.percentage >= (a.quiz.passingPercentage ?? 70)
    ).length;
    const quizAvgScore =
      evaluatedQuizzes.length > 0
        ? Math.round(
            (evaluatedQuizzes.reduce((s, a) => s + a.percentage, 0) / evaluatedQuizzes.length) * 10
          ) / 10
        : 0;

    const gradedAssignments = assignmentSubmissions.filter(
      (s) => s.status === SubmissionStatus.GRADED && typeof s.score === 'number' && s.assignment.maxScore > 0
    );
    const assignmentAvgScore =
      gradedAssignments.length > 0
        ? Math.round(
            (gradedAssignments.reduce((s, a) => s + ((a.score || 0) / a.assignment.maxScore) * 100, 0) /
              gradedAssignments.length) *
              10
          ) / 10
        : 0;

    // Activity breakdown & completion trend
    const activityByTypeMap = new Map<string, number>();
    for (const act of learningActivities) {
      activityByTypeMap.set(act.activityType, (activityByTypeMap.get(act.activityType) || 0) + 1);
    }

    const granularity = resolveTrendGranularity(dateRange);
    const completionBuckets = buildDateBuckets(
      completedLessonsInRange
        .map((r) => r.completedAt)
        .filter((d): d is Date => d instanceof Date),
      granularity
    );
    const activityBuckets = buildDateBuckets(
      learningActivities.map((a) => a.createdAt),
      granularity
    );
    const bucketKeys = Array.from(
      new Set([...completionBuckets.keys(), ...activityBuckets.keys()])
    ).sort();

    const activeComps = competencyProfiles.filter((p) => p.competency.isActive);
    const demonstratedCount = activeComps.filter(
      (p) => p.status === CompetencyStatus.DEMONSTRATED
    ).length;
    const developingCount = activeComps.filter(
      (p) => p.status === CompetencyStatus.DEVELOPING
    ).length;
    const notYetCount = activeComps.filter(
      (p) => p.status === CompetencyStatus.NOT_YET_DEMONSTRATED
    ).length;

    const issuedCertificatesCount = certificates.filter(
      (c) => c.status === CertificateStatus.ISSUED
    ).length;
    const achievedGoalsCount = learningGoals.filter(
      (g) => g.status === LearningGoalStatus.COMPLETED
    ).length;
    const activeGoalsCount = learningGoals.filter(
      (g) => g.status === LearningGoalStatus.ACTIVE
    ).length;

    return {
      filters: {
        startDate: filters.startDate || null,
        endDate: filters.endDate || null,
        courseId: filters.courseId || null,
      },
      summary: {
        enrolledCoursesCount: aggregates.enrolledCoursesCount,
        completedCoursesCount: aggregates.completedCoursesCount,
        inProgressCoursesCount: aggregates.inProgressCoursesCount,
        overallCompletionRate: aggregates.overallCompletionRate,
        lessonsCompletedInRange: completedLessonsInRange.length,
        totalLessonsAvailable: aggregates.totalLessonsAvailable,
        totalLessonsCompleted: aggregates.activeLessonsCompleted,
        evaluatedQuizzesCount: evaluatedQuizzes.length,
        quizPassRate:
          evaluatedQuizzes.length > 0
            ? Math.round((quizPassedCount / evaluatedQuizzes.length) * 100)
            : 0,
        averageQuizScore: quizAvgScore,
        assignmentSubmissionsCount: assignmentSubmissions.length,
        gradedAssignmentsCount: gradedAssignments.length,
        averageAssignmentScore: assignmentAvgScore,
        learningActivitiesCount: learningActivities.length,
        competenciesDemonstrated: demonstratedCount,
        competenciesDeveloping: developingCount,
        competenciesNotYet: notYetCount,
        certificatesIssued: issuedCertificatesCount,
        certificatesTotal: certificates.length,
        activeLearningGoals: activeGoalsCount,
        achievedLearningGoals: achievedGoalsCount,
      },
      courseProgress: courseSummaries.map((c) => ({
        courseId: c.courseId,
        courseTitle: c.courseTitle,
        programmeTitle: c.programmeTitle ?? null,
        status: c.status,
        completedLessons: c.completedLessons,
        totalLessons: c.totalLessons,
        completionPercentage: c.progressPercentage,
        quizzesAttempted: c.quizzesAttempted,
        averageQuizScore: c.averageQuizScore ?? null,
      })),
      activityBreakdown: Array.from(activityByTypeMap.entries()).map(([eventType, count]) => ({
        eventType,
        count,
      })),
      activityTrend: bucketKeys.map((bucket) => ({
        bucket,
        lessonsCompleted: completionBuckets.get(bucket) || 0,
        activitiesCount: activityBuckets.get(bucket) || 0,
      })),
      recentAssessments: evaluatedQuizzes.slice(0, 15).map((a) => ({
        attemptId: a.id,
        quizTitle: a.quiz.title,
        courseTitle: a.quiz.course.title,
        percentage: a.percentage,
        passed: a.percentage >= (a.quiz.passingPercentage ?? 70),
        submittedAt: a.submittedAt,
      })),
      competencies: activeComps.map((p) => ({
        competencyId: p.competency.id,
        code: p.competency.code,
        name: p.competency.name,
        status: p.status,
        proficiencyScore: p.proficiencyScore,
        evidenceCount: p.evidenceCount,
      })),
      certificates,
      learningGoals,
    };
  },

  exportStudentAnalyticsCsv(data: {
    courseProgress: Array<{
      courseTitle: string;
      programmeTitle: string | null;
      status: EnrollmentStatus;
      completedLessons: number;
      totalLessons: number;
      completionPercentage: number;
      quizzesAttempted: number;
      averageQuizScore: number | null;
    }>;
  }): string {
    const headers = [
      'Course Title',
      'Programme',
      'Enrollment Status',
      'Completed Lessons',
      'Total Lessons',
      'Completion (%)',
      'Quizzes Attempted',
      'Average Quiz Score (%)',
    ];
    const rows = data.courseProgress.map((c) => [
      sanitizeCsvField(c.courseTitle),
      sanitizeCsvField(c.programmeTitle || 'N/A'),
      sanitizeCsvField(c.status),
      sanitizeCsvField(c.completedLessons),
      sanitizeCsvField(c.totalLessons),
      sanitizeCsvField(`${c.completionPercentage}%`),
      sanitizeCsvField(c.quizzesAttempted),
      sanitizeCsvField(c.averageQuizScore !== null ? `${c.averageQuizScore}%` : 'N/A'),
    ]);
    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  },

  /**
   * Real-time Trainer / Instructor Analytics scoped strictly to authorized courses.
   */
  async getTrainerAnalytics(
    actor: { id: string; role: Role },
    filters: AnalyticsFilterOptions = {}
  ) {
    const dateRange = parseDateRange(filters.startDate, filters.endDate);

    if (filters.courseId && actor.role !== Role.ADMIN) {
      const targetCourse = await prisma.course.findUnique({
        where: { id: filters.courseId },
        select: { id: true, instructorId: true, programmeId: true },
      });
      if (!targetCourse) {
        throw ApiError.notFound(`Course with ID ${filters.courseId} not found.`);
      }
      if (!(await canManageCourse(targetCourse, actor))) {
        throw ApiError.forbidden(
          'You do not have permission to view analytics for this course.',
          'FORBIDDEN_RESOURCE'
        );
      }
    }

    const scopeWhere = actor.role !== Role.ADMIN ? await instructorCourseScopeWhere(actor) : {};
    const courseWhere: Record<string, unknown> = {
      ...scopeWhere,
      ...(filters.courseId ? { id: filters.courseId } : {}),
      ...(filters.programmeId ? { programmeId: filters.programmeId } : {}),
    };

    const courses = await prisma.course.findMany({
      where: courseWhere,
      select: {
        id: true,
        title: true,
        publicationStatus: true,
        programmeId: true,
        programme: { select: { id: true, title: true } },
        modules: {
          select: {
            lessons: {
              where: { publicationStatus: PublicationStatus.PUBLISHED },
              select: { id: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const courseIds = courses.map((c) => c.id);
    if (courseIds.length === 0) {
      return {
        filters: {
          startDate: filters.startDate || null,
          endDate: filters.endDate || null,
          courseId: filters.courseId || null,
          programmeId: filters.programmeId || null,
        },
        overview: {
          coursesCount: 0,
          totalEnrollments: 0,
          activeEnrollments: 0,
          completedEnrollments: 0,
          droppedEnrollments: 0,
          uniqueStudents: 0,
          averageCourseCompletion: 0,
          totalPublishedLessons: 0,
          lessonsCompletedInRange: 0,
          participationEvents: 0,
          activeParticipatingStudents: 0,
          discussionPostsCount: 0,
          attendancePresentCount: 0,
          attendanceTotalRecords: 0,
          assignmentTotalCount: 0,
          assignmentSubmissionsCount: 0,
          gradedAssignmentsCount: 0,
          pendingAssignmentGradingCount: 0,
          pendingQuizGradingCount: 0,
          totalPendingGradingWorkload: 0,
          evaluatedQuizAttemptsCount: 0,
          averageQuizScore: 0,
          quizPassRate: 0,
          averageAssignmentScore: 0,
          competencyDemonstratedCount: 0,
          competencyDevelopingCount: 0,
          competencyNotYetCount: 0,
          certificatesIssuedCount: 0,
        },
        attendanceBreakdown: [],
        enrollmentTrend: [],
        courseBreakdown: [],
      };
    }

    const [
      enrollments,
      completedProgressInRange,
      allCompletedProgress,
      activities,
      discussionCount,
      attendanceGroups,
      assignments,
      assignmentSubmissions,
      quizAttempts,
      certificatesIssued,
    ] = await Promise.all([
      prisma.enrollment.findMany({
        where: {
          courseId: { in: courseIds },
          ...(dateRange ? { enrolledAt: dateRange } : {}),
        },
        select: {
          userId: true,
          courseId: true,
          status: true,
          enrolledAt: true,
          completedAt: true,
        },
      }),
      prisma.lessonProgress.count({
        where: {
          isCompleted: true,
          ...(dateRange ? { completedAt: dateRange } : {}),
          lesson: {
            publicationStatus: PublicationStatus.PUBLISHED,
            module: { courseId: { in: courseIds } },
          },
        },
      }),
      prisma.lessonProgress.findMany({
        where: {
          isCompleted: true,
          lesson: {
            publicationStatus: PublicationStatus.PUBLISHED,
            module: { courseId: { in: courseIds } },
          },
        },
        select: {
          userId: true,
          lesson: { select: { module: { select: { courseId: true } } } },
        },
      }),
      prisma.learningActivity.findMany({
        where: {
          courseId: { in: courseIds },
          ...(dateRange ? { createdAt: dateRange } : {}),
        },
        select: { userId: true, courseId: true },
      }),
      prisma.courseDiscussion.count({
        where: {
          courseId: { in: courseIds },
          ...(dateRange ? { createdAt: dateRange } : {}),
        },
      }),
      prisma.sessionAttendance.groupBy({
        by: ['status'],
        where: {
          session: {
            courseId: { in: courseIds },
            ...(dateRange ? { scheduledStart: dateRange } : {}),
          },
        },
        _count: { _all: true },
      }),
      prisma.assignment.findMany({
        where: {
          courseId: { in: courseIds },
          status: AssignmentStatus.PUBLISHED,
        },
        select: { id: true, courseId: true, maxScore: true },
      }),
      prisma.assignmentSubmission.findMany({
        where: {
          assignment: { courseId: { in: courseIds } },
          ...(dateRange ? { submittedAt: dateRange } : {}),
        },
        select: {
          status: true,
          score: true,
          assignment: { select: { courseId: true, maxScore: true } },
        },
      }),
      prisma.quizAttempt.findMany({
        where: {
          quiz: { courseId: { in: courseIds } },
          ...(dateRange ? { submittedAt: dateRange } : {}),
        },
        select: {
          status: true,
          percentage: true,
          quiz: { select: { courseId: true, passingPercentage: true } },
        },
      }),
      prisma.certificate.groupBy({
        by: ['courseId'],
        where: {
          courseId: { in: courseIds },
          status: CertificateStatus.ISSUED,
          ...(dateRange ? { issuedAt: dateRange } : {}),
        },
        _count: { _all: true },
      }),
    ]);

    const enrolledStudentIds = Array.from(new Set(enrollments.map((e) => e.userId)));

    // Competency outcomes for learners enrolled in these trainer courses
    const competencyCounts = { demonstrated: 0, developing: 0, notYet: 0 };
    if (enrolledStudentIds.length > 0) {
      const compGroups = await prisma.studentCompetencyProfile.groupBy({
        by: ['status'],
        where: {
          studentId: { in: enrolledStudentIds },
          competency: { isActive: true },
        },
        _count: { _all: true },
      });
      for (const g of compGroups) {
        if (g.status === CompetencyStatus.DEMONSTRATED) competencyCounts.demonstrated = g._count._all;
        else if (g.status === CompetencyStatus.DEVELOPING) competencyCounts.developing = g._count._all;
        else if (g.status === CompetencyStatus.NOT_YET_DEMONSTRATED) competencyCounts.notYet = g._count._all;
      }
    }

    const completedPerStudentCourse = new Map<string, number>();
    for (const lp of allCompletedProgress) {
      const key = `${lp.userId}_${lp.lesson.module.courseId}`;
      completedPerStudentCourse.set(key, (completedPerStudentCourse.get(key) || 0) + 1);
    }

    const participationByCourse = new Map<string, number>();
    const activeParticipants = new Set<string>();
    for (const act of activities) {
      activeParticipants.add(act.userId);
      if (act.courseId) {
        participationByCourse.set(act.courseId, (participationByCourse.get(act.courseId) || 0) + 1);
      }
    }

    const certsByCourse = new Map<string, number>();
    let certificatesIssuedCount = 0;
    for (const c of certificatesIssued) {
      if (c.courseId) certsByCourse.set(c.courseId, c._count._all);
      certificatesIssuedCount += c._count._all;
    }

    const attendanceMap = new Map<AttendanceStatus, number>();
    let attendanceTotalRecords = 0;
    for (const row of attendanceGroups) {
      attendanceMap.set(row.status, row._count._all);
      attendanceTotalRecords += row._count._all;
    }

    const evaluatedQuizAttempts = quizAttempts.filter((a) => a.status === AttemptStatus.EVALUATED);
    const pendingQuizGradingCount = quizAttempts.filter(
      (a) => a.status === AttemptStatus.SUBMITTED
    ).length;
    const quizPassedCount = evaluatedQuizAttempts.filter(
      (a) => a.percentage >= (a.quiz.passingPercentage ?? 70)
    ).length;
    const averageQuizScore =
      evaluatedQuizAttempts.length > 0
        ? Math.round(
            (evaluatedQuizAttempts.reduce((s, a) => s + a.percentage, 0) /
              evaluatedQuizAttempts.length) *
              10
          ) / 10
        : 0;

    const pendingAssignmentGradingCount = assignmentSubmissions.filter(
      (s) => s.status === SubmissionStatus.SUBMITTED || s.status === SubmissionStatus.UNDER_REVIEW
    ).length;
    const gradedAssignments = assignmentSubmissions.filter(
      (s) => s.status === SubmissionStatus.GRADED && typeof s.score === 'number' && s.assignment.maxScore > 0
    );
    const averageAssignmentScore =
      gradedAssignments.length > 0
        ? Math.round(
            (gradedAssignments.reduce((s, a) => s + ((a.score || 0) / a.assignment.maxScore) * 100, 0) /
              gradedAssignments.length) *
              10
          ) / 10
        : 0;

    const courseBreakdown = courses.map((course) => {
      const totalPublishedLessons = course.modules.reduce((acc, m) => acc + m.lessons.length, 0);
      const courseEnrs = enrollments.filter((e) => e.courseId === course.id);
      const activeOrCompleted = courseEnrs.filter((e) => e.status !== EnrollmentStatus.DROPPED);
      let sumPct = 0;
      for (const e of activeOrCompleted) {
        const done = completedPerStudentCourse.get(`${e.userId}_${course.id}`) || 0;
        sumPct += totalPublishedLessons > 0 ? Math.round((done / totalPublishedLessons) * 100) : 0;
      }
      const avgCompletion =
        activeOrCompleted.length > 0 ? Math.round(sumPct / activeOrCompleted.length) : 0;

      const courseQuizzes = evaluatedQuizAttempts.filter((a) => a.quiz.courseId === course.id);
      const courseQuizAvg =
        courseQuizzes.length > 0
          ? Math.round((courseQuizzes.reduce((s, a) => s + a.percentage, 0) / courseQuizzes.length) * 10) / 10
          : 0;
      const coursePendingQuizzes = quizAttempts.filter(
        (a) => a.quiz.courseId === course.id && a.status === AttemptStatus.SUBMITTED
      ).length;
      const coursePendingAss = assignmentSubmissions.filter(
        (s) =>
          s.assignment.courseId === course.id &&
          (s.status === SubmissionStatus.SUBMITTED || s.status === SubmissionStatus.UNDER_REVIEW)
      ).length;
      const courseSubsCount = assignmentSubmissions.filter(
        (s) => s.assignment.courseId === course.id
      ).length;

      return {
        courseId: course.id,
        title: course.title,
        programmeTitle: course.programme?.title ?? null,
        publicationStatus: course.publicationStatus,
        totalLessons: totalPublishedLessons,
        totalEnrollments: courseEnrs.length,
        activeEnrollments: courseEnrs.filter((e) => e.status === EnrollmentStatus.ACTIVE).length,
        completedEnrollments: courseEnrs.filter((e) => e.status === EnrollmentStatus.COMPLETED).length,
        averageCompletionPercentage: avgCompletion,
        averageQuizScore: courseQuizAvg,
        assignmentSubmissionsCount: courseSubsCount,
        pendingGradingCount: coursePendingQuizzes + coursePendingAss,
        participationEvents: participationByCourse.get(course.id) || 0,
        certificatesIssued: certsByCourse.get(course.id) || 0,
      };
    });

    const granularity = resolveTrendGranularity(dateRange);
    const enrolledBuckets = buildDateBuckets(
      enrollments.map((e) => e.enrolledAt),
      granularity
    );
    const completedBuckets = buildDateBuckets(
      enrollments.map((e) => e.completedAt).filter((d): d is Date => d instanceof Date),
      granularity
    );
    const trendKeys = Array.from(
      new Set([...enrolledBuckets.keys(), ...completedBuckets.keys()])
    ).sort();

    const activeEnrollments = enrollments.filter((e) => e.status === EnrollmentStatus.ACTIVE).length;
    const completedEnrollments = enrollments.filter((e) => e.status === EnrollmentStatus.COMPLETED).length;
    const droppedEnrollments = enrollments.filter((e) => e.status === EnrollmentStatus.DROPPED).length;
    const avgCourseCompletion =
      courseBreakdown.length > 0
        ? Math.round(
            courseBreakdown.reduce((s, c) => s + c.averageCompletionPercentage, 0) /
              courseBreakdown.length
          )
        : 0;

    return {
      filters: {
        startDate: filters.startDate || null,
        endDate: filters.endDate || null,
        courseId: filters.courseId || null,
        programmeId: filters.programmeId || null,
      },
      overview: {
        coursesCount: courses.length,
        totalEnrollments: enrollments.length,
        activeEnrollments,
        completedEnrollments,
        droppedEnrollments,
        uniqueStudents: enrolledStudentIds.length,
        averageCourseCompletion: avgCourseCompletion,
        totalPublishedLessons: courseBreakdown.reduce((s, c) => s + c.totalLessons, 0),
        lessonsCompletedInRange: completedProgressInRange,
        participationEvents: activities.length,
        activeParticipatingStudents: activeParticipants.size,
        discussionPostsCount: discussionCount,
        attendancePresentCount: attendanceMap.get(AttendanceStatus.PRESENT) || 0,
        attendanceTotalRecords,
        assignmentTotalCount: assignments.length,
        assignmentSubmissionsCount: assignmentSubmissions.length,
        gradedAssignmentsCount: gradedAssignments.length,
        pendingAssignmentGradingCount,
        pendingQuizGradingCount,
        totalPendingGradingWorkload: pendingQuizGradingCount + pendingAssignmentGradingCount,
        evaluatedQuizAttemptsCount: evaluatedQuizAttempts.length,
        averageQuizScore,
        quizPassRate:
          evaluatedQuizAttempts.length > 0
            ? Math.round((quizPassedCount / evaluatedQuizAttempts.length) * 100)
            : 0,
        averageAssignmentScore,
        competencyDemonstratedCount: competencyCounts.demonstrated,
        competencyDevelopingCount: competencyCounts.developing,
        competencyNotYetCount: competencyCounts.notYet,
        certificatesIssuedCount,
      },
      attendanceBreakdown: [
        AttendanceStatus.PRESENT,
        AttendanceStatus.LATE,
        AttendanceStatus.EXCUSED,
        AttendanceStatus.ABSENT,
      ].map((st) => ({ status: st, count: attendanceMap.get(st) || 0 })),
      enrollmentTrend: trendKeys.map((bucket) => ({
        bucket,
        enrollments: enrolledBuckets.get(bucket) || 0,
        completions: completedBuckets.get(bucket) || 0,
      })),
      courseBreakdown,
    };
  },

  exportTrainerAnalyticsCsv(data: {
    courseBreakdown: Array<{
      title: string;
      programmeTitle: string | null;
      publicationStatus: PublicationStatus;
      totalEnrollments: number;
      activeEnrollments: number;
      completedEnrollments: number;
      averageCompletionPercentage: number;
      averageQuizScore: number;
      assignmentSubmissionsCount: number;
      pendingGradingCount: number;
      participationEvents: number;
      certificatesIssued: number;
    }>;
  }): string {
    const headers = [
      'Course',
      'Programme',
      'Status',
      'Total Enrollments',
      'Active',
      'Completed',
      'Avg Completion (%)',
      'Avg Quiz Score (%)',
      'Assignment Submissions',
      'Pending Grading',
      'Participation Events',
      'Certificates Issued',
    ];
    const rows = data.courseBreakdown.map((c) => [
      sanitizeCsvField(c.title),
      sanitizeCsvField(c.programmeTitle || 'N/A'),
      sanitizeCsvField(c.publicationStatus),
      sanitizeCsvField(c.totalEnrollments),
      sanitizeCsvField(c.activeEnrollments),
      sanitizeCsvField(c.completedEnrollments),
      sanitizeCsvField(`${c.averageCompletionPercentage}%`),
      sanitizeCsvField(`${c.averageQuizScore}%`),
      sanitizeCsvField(c.assignmentSubmissionsCount),
      sanitizeCsvField(c.pendingGradingCount),
      sanitizeCsvField(c.participationEvents),
      sanitizeCsvField(c.certificatesIssued),
    ]);
    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  },

  /**
   * Real-time Administrator Platform Analytics with date, course, and programme filters.
   */
  async getAdminAnalytics(filters: AnalyticsFilterOptions = {}) {
    const dateRange = parseDateRange(filters.startDate, filters.endDate);

    const courseWhere: Record<string, unknown> = {
      ...(filters.courseId ? { id: filters.courseId } : {}),
      ...(filters.programmeId ? { programmeId: filters.programmeId } : {}),
    };

    const enrollmentCourseFilter =
      filters.courseId || filters.programmeId
        ? {
            ...(filters.courseId ? { courseId: filters.courseId } : {}),
            ...(filters.programmeId ? { course: { programmeId: filters.programmeId } } : {}),
          }
        : {};

    const [
      userGroups,
      activeTrainersCount,
      publishedCourseInstructors,
      courseGroups,
      programmes,
      courses,
      enrollments,
      quizAttempts,
      activityGroups,
      lessonsCompletedInPeriod,
      discussionPostsInPeriod,
      attendanceCountInPeriod,
      certificateGroups,
      activeCompetencies,
      competencyProfiles,
    ] = await Promise.all([
      prisma.user.groupBy({
        by: ['role', 'accountStatus'],
        _count: { _all: true },
      }),
      prisma.user.count({
        where: {
          role: Role.INSTRUCTOR,
          accountStatus: AccountStatus.ACTIVE,
          trainerApprovalStatus: TrainerApprovalStatus.APPROVED,
        },
      }),
      prisma.course.findMany({
        where: { publicationStatus: PublicationStatus.PUBLISHED },
        distinct: ['instructorId'],
        select: { instructorId: true },
      }),
      prisma.course.groupBy({
        by: ['publicationStatus'],
        where: courseWhere,
        _count: { _all: true },
      }),
      prisma.programme.findMany({
        where: filters.programmeId ? { id: filters.programmeId } : undefined,
        select: {
          id: true,
          title: true,
          programmeType: true,
          status: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.course.findMany({
        where: courseWhere,
        select: { id: true, title: true, programmeId: true, publicationStatus: true },
      }),
      prisma.enrollment.findMany({
        where: {
          ...enrollmentCourseFilter,
          ...(dateRange ? { enrolledAt: dateRange } : {}),
        },
        select: {
          id: true,
          userId: true,
          courseId: true,
          status: true,
          enrolledAt: true,
          completedAt: true,
          course: { select: { programmeId: true } },
        },
      }),
      prisma.quizAttempt.findMany({
        where: {
          status: AttemptStatus.EVALUATED,
          ...(dateRange ? { submittedAt: dateRange } : {}),
          ...(filters.courseId || filters.programmeId
            ? {
                quiz: {
                  ...(filters.courseId ? { courseId: filters.courseId } : {}),
                  ...(filters.programmeId ? { course: { programmeId: filters.programmeId } } : {}),
                },
              }
            : {}),
        },
        select: {
          percentage: true,
          quiz: {
            select: {
              passingPercentage: true,
              courseId: true,
              course: { select: { programmeId: true } },
            },
          },
        },
      }),
      prisma.learningActivity.groupBy({
        by: ['activityType'],
        where: {
          ...(filters.courseId ? { courseId: filters.courseId } : {}),
          ...(filters.programmeId ? { course: { programmeId: filters.programmeId } } : {}),
          ...(dateRange ? { createdAt: dateRange } : {}),
        },
        _count: { _all: true },
      }),
      prisma.lessonProgress.count({
        where: {
          isCompleted: true,
          ...(dateRange ? { completedAt: dateRange } : {}),
          lesson: {
            publicationStatus: PublicationStatus.PUBLISHED,
            ...(filters.courseId || filters.programmeId
              ? {
                  module: {
                    ...(filters.courseId ? { courseId: filters.courseId } : {}),
                    ...(filters.programmeId ? { course: { programmeId: filters.programmeId } } : {}),
                  },
                }
              : {}),
          },
        },
      }),
      prisma.courseDiscussion.count({
        where: {
          ...(filters.courseId ? { courseId: filters.courseId } : {}),
          ...(filters.programmeId ? { course: { programmeId: filters.programmeId } } : {}),
          ...(dateRange ? { createdAt: dateRange } : {}),
        },
      }),
      prisma.sessionAttendance.count({
        where: {
          ...(filters.courseId || filters.programmeId || dateRange
            ? {
                session: {
                  ...(filters.courseId ? { courseId: filters.courseId } : {}),
                  ...(filters.programmeId ? { course: { programmeId: filters.programmeId } } : {}),
                  ...(dateRange ? { scheduledStart: dateRange } : {}),
                },
              }
            : {}),
        },
      }),
      prisma.certificate.groupBy({
        by: ['status', 'programmeId'],
        where: {
          ...(filters.courseId ? { courseId: filters.courseId } : {}),
          ...(filters.programmeId ? { programmeId: filters.programmeId } : {}),
          ...(dateRange ? { issuedAt: dateRange } : {}),
        },
        _count: { _all: true },
      }),
      prisma.competency.findMany({
        where: { isActive: true },
        select: { id: true, code: true, name: true },
        orderBy: { code: 'asc' },
      }),
      prisma.studentCompetencyProfile.findMany({
        select: { competencyId: true, status: true, studentId: true },
      }),
    ]);

    let totalUsers = 0;
    let totalStudents = 0;
    let activeStudents = 0;
    let totalInstructors = 0;
    let adminsCount = 0;
    for (const u of userGroups) {
      totalUsers += u._count._all;
      if (u.role === Role.STUDENT) {
        totalStudents += u._count._all;
        if (u.accountStatus === AccountStatus.ACTIVE) activeStudents += u._count._all;
      } else if (u.role === Role.INSTRUCTOR) {
        totalInstructors += u._count._all;
      } else if (u.role === Role.ADMIN) {
        adminsCount += u._count._all;
      }
    }

    let totalCourses = 0;
    let publishedCourses = 0;
    let draftCourses = 0;
    let archivedCourses = 0;
    for (const c of courseGroups) {
      totalCourses += c._count._all;
      if (c.publicationStatus === PublicationStatus.PUBLISHED) publishedCourses = c._count._all;
      else if (c.publicationStatus === PublicationStatus.DRAFT) draftCourses = c._count._all;
      else if (c.publicationStatus === PublicationStatus.ARCHIVED) archivedCourses = c._count._all;
    }

    const totalEnrollments = enrollments.length;
    const activeEnrollments = enrollments.filter((e) => e.status === EnrollmentStatus.ACTIVE).length;
    const completedEnrollments = enrollments.filter((e) => e.status === EnrollmentStatus.COMPLETED).length;
    const droppedEnrollments = enrollments.filter((e) => e.status === EnrollmentStatus.DROPPED).length;
    const completionRate =
      totalEnrollments > 0 ? Math.round((completedEnrollments / totalEnrollments) * 100) : 0;

    const granularity = resolveTrendGranularity(dateRange);
    const enrollmentBuckets = buildDateBuckets(
      enrollments.map((e) => e.enrolledAt),
      granularity
    );
    const completionBuckets = buildDateBuckets(
      enrollments.map((e) => e.completedAt).filter((d): d is Date => d instanceof Date),
      granularity
    );
    const trendKeys = Array.from(
      new Set([...enrollmentBuckets.keys(), ...completionBuckets.keys()])
    ).sort();

    const evaluatedAttemptsCount = quizAttempts.length;
    const averageAssessmentScore =
      evaluatedAttemptsCount > 0
        ? Math.round(
            (quizAttempts.reduce((s, a) => s + a.percentage, 0) / evaluatedAttemptsCount) * 10
          ) / 10
        : 0;
    const passedAttempts = quizAttempts.filter(
      (a) => a.percentage >= (a.quiz.passingPercentage ?? 70)
    ).length;
    const assessmentPassRate =
      evaluatedAttemptsCount > 0 ? Math.round((passedAttempts / evaluatedAttemptsCount) * 100) : 0;

    const scoreBands = [
      { band: '85-100%', count: quizAttempts.filter((a) => a.percentage >= 85).length },
      { band: '70-84%', count: quizAttempts.filter((a) => a.percentage >= 70 && a.percentage < 85).length },
      { band: '50-69%', count: quizAttempts.filter((a) => a.percentage >= 50 && a.percentage < 70).length },
      { band: '<50%', count: quizAttempts.filter((a) => a.percentage < 50).length },
    ];

    let certificatesIssuedCount = 0;
    let certificatesRevokedCount = 0;
    const certsByProgramme = new Map<string, number>();
    for (const c of certificateGroups) {
      if (c.status === CertificateStatus.ISSUED) {
        certificatesIssuedCount += c._count._all;
        if (c.programmeId) {
          certsByProgramme.set(
            c.programmeId,
            (certsByProgramme.get(c.programmeId) || 0) + c._count._all
          );
        }
      } else if (c.status === CertificateStatus.REVOKED) {
        certificatesRevokedCount += c._count._all;
      }
    }

    const filteredStudentIds =
      filters.courseId || filters.programmeId
        ? new Set(enrollments.map((e) => e.userId))
        : null;

    const competencyDistribution = activeCompetencies.map((comp) => {
      const matching = competencyProfiles.filter(
        (p) =>
          p.competencyId === comp.id &&
          (!filteredStudentIds || filteredStudentIds.has(p.studentId))
      );
      const demonstrated = matching.filter((p) => p.status === CompetencyStatus.DEMONSTRATED).length;
      const developing = matching.filter((p) => p.status === CompetencyStatus.DEVELOPING).length;
      const notYet = matching.filter((p) => p.status === CompetencyStatus.NOT_YET_DEMONSTRATED).length;
      const evaluatedTotal = demonstrated + developing + notYet;
      return {
        competencyId: comp.id,
        code: comp.code,
        name: comp.name,
        demonstrated,
        developing,
        notYetDemonstrated: notYet,
        attainmentRate: evaluatedTotal > 0 ? Math.round((demonstrated / evaluatedTotal) * 100) : 0,
      };
    });

    const programmePerformance = programmes.map((prog) => {
      const progCourses = courses.filter((c) => c.programmeId === prog.id);
      const progEnrs = enrollments.filter((e) => e.course.programmeId === prog.id);
      const progCompleted = progEnrs.filter((e) => e.status === EnrollmentStatus.COMPLETED).length;
      const progQuizzes = quizAttempts.filter((a) => a.quiz.course.programmeId === prog.id);
      const progQuizAvg =
        progQuizzes.length > 0
          ? Math.round((progQuizzes.reduce((s, a) => s + a.percentage, 0) / progQuizzes.length) * 10) / 10
          : 0;
      return {
        programmeId: prog.id,
        title: prog.title,
        programmeType: prog.programmeType,
        status: prog.status,
        coursesCount: progCourses.length,
        enrollmentsCount: progEnrs.length,
        completedCount: progCompleted,
        completionRate:
          progEnrs.length > 0 ? Math.round((progCompleted / progEnrs.length) * 100) : 0,
        certificatesIssued: certsByProgramme.get(prog.id) || 0,
        averageAssessmentScore: progQuizAvg,
      };
    });

    const engagementEventsTotal = activityGroups.reduce((s, g) => s + g._count._all, 0);

    return {
      filters: {
        startDate: filters.startDate || null,
        endDate: filters.endDate || null,
        courseId: filters.courseId || null,
        programmeId: filters.programmeId || null,
      },
      overview: {
        totalUsers,
        totalStudents,
        activeStudents,
        totalInstructors,
        activeTrainers: activeTrainersCount,
        instructorsTeachingPublishedCourses: publishedCourseInstructors.length,
        adminsCount,
        totalProgrammes: programmes.length,
        activeProgrammes: programmes.filter((p) => p.status === 'ACTIVE').length,
        totalCourses,
        publishedCourses,
        draftCourses,
        archivedCourses,
        totalEnrollments,
        activeEnrollments,
        completedEnrollments,
        droppedEnrollments,
        completionRate,
        evaluatedAttemptsCount,
        averageAssessmentScore,
        assessmentPassRate,
        certificatesIssuedCount,
        certificatesRevokedCount,
        engagementEventsTotal,
        lessonsCompletedInPeriod,
        discussionPostsInPeriod,
        attendanceCountInPeriod,
      },
      enrollmentTrends: trendKeys.map((bucket) => ({
        bucket,
        enrollments: enrollmentBuckets.get(bucket) || 0,
        completions: completionBuckets.get(bucket) || 0,
      })),
      assessmentScoreBands: scoreBands,
      engagementByType: activityGroups.map((g) => ({
        eventType: g.activityType,
        count: g._count._all,
      })),
      competencyDistribution,
      programmePerformance,
    };
  },

  exportAdminAnalyticsCsv(data: {
    programmePerformance: Array<{
      title: string;
      programmeType: string;
      status: string;
      coursesCount: number;
      enrollmentsCount: number;
      completedCount: number;
      completionRate: number;
      certificatesIssued: number;
      averageAssessmentScore: number;
    }>;
  }): string {
    const headers = [
      'Programme',
      'Type',
      'Status',
      'Courses',
      'Enrollments',
      'Completed',
      'Completion Rate (%)',
      'Certificates Issued',
      'Avg Assessment Score (%)',
    ];
    const rows = data.programmePerformance.map((p) => [
      sanitizeCsvField(p.title),
      sanitizeCsvField(p.programmeType),
      sanitizeCsvField(p.status),
      sanitizeCsvField(p.coursesCount),
      sanitizeCsvField(p.enrollmentsCount),
      sanitizeCsvField(p.completedCount),
      sanitizeCsvField(`${p.completionRate}%`),
      sanitizeCsvField(p.certificatesIssued),
      sanitizeCsvField(`${p.averageAssessmentScore}%`),
    ]);
    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  },
};
