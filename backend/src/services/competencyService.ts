import {
  CompetencySourceType,
  CompetencyStatus,
  NotificationType,
  Prisma,
  Role,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { notificationService } from './notificationService.js';
import { parseDateRange } from '../controllers/reportController.js';
import { logger } from '../utils/logger.js';

const VERIFIED_SOURCE_TYPES = new Set<CompetencySourceType>([
  CompetencySourceType.QUIZ_ATTEMPT,
  CompetencySourceType.ASSIGNMENT_SUBMISSION,
  CompetencySourceType.RUBRIC_CRITERION,
  CompetencySourceType.TRAINER_EVALUATION,
]);

function inferScoreFromStatus(status: CompetencyStatus): number {
  switch (status) {
    case CompetencyStatus.DEMONSTRATED:
      return 85;
    case CompetencyStatus.DEVELOPING:
      return 55;
    case CompetencyStatus.NOT_YET_DEMONSTRATED:
    default:
      return 0;
  }
}

export function statusFromScorePercentage(scorePercentage: number): CompetencyStatus {
  if (scorePercentage >= 75) return CompetencyStatus.DEMONSTRATED;
  if (scorePercentage > 0) return CompetencyStatus.DEVELOPING;
  return CompetencyStatus.NOT_YET_DEMONSTRATED;
}

export function computeCompetencySummaryFromEvidences(
  evidences: Array<{
    sourceType: CompetencySourceType;
    scorePercentage: number | null;
    achievedStatus: CompetencyStatus;
    feedback: string | null;
    evaluatedAt: Date;
  }>
): {
  status: CompetencyStatus;
  proficiencyScore: number;
  evidenceCount: number;
  lastEvaluatedAt: Date | null;
  latestFeedback: string | null;
} {
  if (evidences.length === 0) {
    return {
      status: CompetencyStatus.NOT_YET_DEMONSTRATED,
      proficiencyScore: 0,
      evidenceCount: 0,
      lastEvaluatedAt: null,
      latestFeedback: null,
    };
  }

  // Evidences should be sorted newest-first
  const sorted = [...evidences].sort(
    (a, b) => b.evaluatedAt.getTime() - a.evaluatedAt.getTime()
  );

  const verified = sorted.filter((ev) => VERIFIED_SOURCE_TYPES.has(ev.sourceType));
  const latestWithFeedback = sorted.find((ev) => Boolean(ev.feedback?.trim()));

  const newestEvidence = sorted[0]!;
  if (verified.length === 0) {
    // Unreviewed student portfolio evidence or activity never auto-marks DEMONSTRATED
    return {
      status: CompetencyStatus.DEVELOPING,
      proficiencyScore: 30,
      evidenceCount: sorted.length,
      lastEvaluatedAt: newestEvidence.evaluatedAt,
      latestFeedback: latestWithFeedback?.feedback ?? null,
    };
  }

  // Recency-weighted score across verified assessments & trainer evaluations (newest verified has weight 2)
  let totalWeight = 0;
  let weightedSum = 0;

  verified.forEach((ev, index) => {
    const baseWeight = ev.sourceType === CompetencySourceType.TRAINER_EVALUATION ? 1.5 : 1;
    const recencyWeight = index === 0 ? baseWeight * 2 : baseWeight;
    const effectiveScore =
      ev.scorePercentage !== null && ev.scorePercentage !== undefined
        ? ev.scorePercentage
        : inferScoreFromStatus(ev.achievedStatus);

    totalWeight += recencyWeight;
    weightedSum += effectiveScore * recencyWeight;
  });

  const proficiencyScore =
    totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : 0;

  const latestTrainerEval = verified.find(
    (ev) => ev.sourceType === CompetencySourceType.TRAINER_EVALUATION
  );

  let status: CompetencyStatus;
  if (
    latestTrainerEval &&
    latestTrainerEval.achievedStatus === CompetencyStatus.NOT_YET_DEMONSTRATED &&
    verified[0] === latestTrainerEval
  ) {
    status = CompetencyStatus.NOT_YET_DEMONSTRATED;
  } else if (
    (latestTrainerEval &&
      latestTrainerEval.achievedStatus === CompetencyStatus.DEMONSTRATED &&
      verified[0] === latestTrainerEval) ||
    proficiencyScore >= 75
  ) {
    status = CompetencyStatus.DEMONSTRATED;
  } else if (proficiencyScore > 0 || verified.some((v) => v.achievedStatus === CompetencyStatus.DEVELOPING)) {
    status = CompetencyStatus.DEVELOPING;
  } else {
    status = CompetencyStatus.NOT_YET_DEMONSTRATED;
  }

  return {
    status,
    proficiencyScore:
      status === CompetencyStatus.DEMONSTRATED && proficiencyScore < 75
        ? Math.max(proficiencyScore, 80)
        : proficiencyScore,
    evidenceCount: sorted.length,
    lastEvaluatedAt: newestEvidence.evaluatedAt,
    latestFeedback: latestWithFeedback?.feedback ?? null,
  };
}

export const competencyService = {
  /**
   * Recomputes and persists the student's aggregate StudentCompetencyProfile from verified evidence.
   * Never marks DEMONSTRATED merely because lessons or a course were completed.
   */
  async recalculateStudentCompetencyProfile(studentId: string, competencyId: string) {
    if (
      typeof prisma.competencyEvidence?.findMany !== 'function' ||
      typeof prisma.studentCompetencyProfile?.upsert !== 'function'
    ) {
      return null;
    }

    const evidences = await prisma.competencyEvidence.findMany({
      where: { studentId, competencyId },
      orderBy: [{ evaluatedAt: 'desc' }, { createdAt: 'desc' }],
      select: {
        sourceType: true,
        scorePercentage: true,
        achievedStatus: true,
        feedback: true,
        evaluatedAt: true,
      },
    });

    const summary = computeCompetencySummaryFromEvidences(evidences);

    return prisma.studentCompetencyProfile.upsert({
      where: {
        studentId_competencyId: {
          studentId,
          competencyId,
        },
      },
      create: {
        studentId,
        competencyId,
        status: summary.status,
        proficiencyScore: summary.proficiencyScore,
        evidenceCount: summary.evidenceCount,
        lastEvaluatedAt: summary.lastEvaluatedAt,
        latestFeedback: summary.latestFeedback,
      },
      update: {
        status: summary.status,
        proficiencyScore: summary.proficiencyScore,
        evidenceCount: summary.evidenceCount,
        lastEvaluatedAt: summary.lastEvaluatedAt,
        latestFeedback: summary.latestFeedback,
      },
    });
  },

  /**
   * Upserts a CompetencyEvidence row keyed by (studentId, competencyId, sourceType, sourceId) when sourceId exists,
   * and recalculates the student's profile.
   */
  async upsertEvidenceAndRecalculate(input: {
    studentId: string;
    competencyId: string;
    courseId?: string | null;
    evaluatorId?: string | null;
    sourceType: CompetencySourceType;
    sourceId?: string | null;
    title: string;
    scorePercentage?: number | null;
    rubricLevel?: string | null;
    achievedStatus: CompetencyStatus;
    feedback?: string | null;
    artifactUrl?: string | null;
    evaluatedAt?: Date;
  }) {
    if (typeof prisma.competencyEvidence?.create !== 'function') {
      return null;
    }

    let evidence;
    if (input.sourceId) {
      const existing = await prisma.competencyEvidence.findFirst({
        where: {
          studentId: input.studentId,
          competencyId: input.competencyId,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
        },
      });

      if (existing) {
        evidence = await prisma.competencyEvidence.update({
          where: { id: existing.id },
          data: {
            courseId: input.courseId ?? existing.courseId,
            evaluatorId: input.evaluatorId ?? existing.evaluatorId,
            title: input.title,
            scorePercentage: input.scorePercentage ?? null,
            rubricLevel: input.rubricLevel ?? existing.rubricLevel,
            achievedStatus: input.achievedStatus,
            feedback: input.feedback !== undefined ? input.feedback : existing.feedback,
            artifactUrl: input.artifactUrl !== undefined ? input.artifactUrl : existing.artifactUrl,
            evaluatedAt: input.evaluatedAt ?? new Date(),
          },
        });
      } else {
        evidence = await prisma.competencyEvidence.create({
          data: {
            studentId: input.studentId,
            competencyId: input.competencyId,
            courseId: input.courseId ?? null,
            evaluatorId: input.evaluatorId ?? null,
            sourceType: input.sourceType,
            sourceId: input.sourceId,
            title: input.title,
            scorePercentage: input.scorePercentage ?? null,
            rubricLevel: input.rubricLevel ?? null,
            achievedStatus: input.achievedStatus,
            feedback: input.feedback ?? null,
            artifactUrl: input.artifactUrl ?? null,
            evaluatedAt: input.evaluatedAt ?? new Date(),
          },
        });
      }
    } else {
      evidence = await prisma.competencyEvidence.create({
        data: {
          studentId: input.studentId,
          competencyId: input.competencyId,
          courseId: input.courseId ?? null,
          evaluatorId: input.evaluatorId ?? null,
          sourceType: input.sourceType,
          sourceId: null,
          title: input.title,
          scorePercentage: input.scorePercentage ?? null,
          rubricLevel: input.rubricLevel ?? null,
          achievedStatus: input.achievedStatus,
          feedback: input.feedback ?? null,
          artifactUrl: input.artifactUrl ?? null,
          evaluatedAt: input.evaluatedAt ?? new Date(),
        },
      });
    }

    const profile = await this.recalculateStudentCompetencyProfile(
      input.studentId,
      input.competencyId
    );

    return { evidence, profile };
  },

  /**
   * Triggered automatically when a mapped quiz attempt is evaluated and released.
   */
  async recordQuizCompetencyEvidence(params: {
    attemptId: string;
    quizId: string;
    quizTitle: string;
    courseId: string;
    studentId: string;
    scorePercentage: number;
    evaluatorId?: string | null;
    feedback?: string | null;
  }) {
    try {
      if (typeof prisma.competencyMapping?.findMany !== 'function') {
        return [];
      }

      const mappings = await prisma.competencyMapping.findMany({
        where: { quizId: params.quizId },
        select: { competencyId: true },
        distinct: ['competencyId'],
      });

      if (mappings.length === 0) return [];

      const achievedStatus = statusFromScorePercentage(params.scorePercentage);
      const results = [];

      for (const mapping of mappings) {
        const res = await this.upsertEvidenceAndRecalculate({
          studentId: params.studentId,
          competencyId: mapping.competencyId,
          courseId: params.courseId,
          evaluatorId: params.evaluatorId ?? null,
          sourceType: CompetencySourceType.QUIZ_ATTEMPT,
          sourceId: params.attemptId,
          title: `Assessment: ${params.quizTitle} (${params.scorePercentage}%)`,
          scorePercentage: params.scorePercentage,
          achievedStatus,
          feedback: params.feedback ?? null,
        });
        if (res) results.push(res);
      }

      return results;
    } catch (err) {
      logger.warn('Non-blocking quiz competency evidence recording failed', {
        quizId: params.quizId,
        attemptId: params.attemptId,
        err,
      });
      return [];
    }
  },

  /**
   * Triggered automatically when a trainer grades an AssignmentSubmission (including Rubric & RubricCriterion mappings).
   */
  async recordAssignmentCompetencyEvidence(params: {
    submissionId: string;
    assignmentId: string;
    assignmentTitle: string;
    courseId: string;
    studentId: string;
    evaluatorId: string;
    score: number;
    maxScore: number;
    feedback?: string | null;
    rubricId?: string | null;
    rubricCriteria?: Array<{ id: string; title: string; maxPoints: number }>;
    rubricScores?: Array<{ criterionId: string; pointsAwarded: number; comment?: string }>;
  }) {
    try {
      if (typeof prisma.competencyMapping?.findMany !== 'function') {
        return [];
      }

      const overallPercentage =
        params.maxScore > 0
          ? Math.round(((params.score / params.maxScore) * 100) * 10) / 10
          : 0;
      const overallStatus = statusFromScorePercentage(overallPercentage);
      const results = [];

      // 1. Criterion-level rubric mappings (highest granularity)
      const criteriaHandledCompetencyIds = new Set<string>();
      if (params.rubricScores && params.rubricScores.length > 0 && params.rubricCriteria?.length) {
        const criterionMap = new Map(params.rubricCriteria.map((c) => [c.id, c]));
        const criterionMappings = await prisma.competencyMapping.findMany({
          where: {
            rubricCriterionId: { in: params.rubricCriteria.map((c) => c.id) },
          },
          select: { competencyId: true, rubricCriterionId: true },
        });

        for (const mapping of criterionMappings) {
          if (!mapping.rubricCriterionId) continue;
          const criterion = criterionMap.get(mapping.rubricCriterionId);
          const scoreEntry = params.rubricScores.find(
            (s) => s.criterionId === mapping.rubricCriterionId
          );
          if (!criterion || !scoreEntry) continue;

          const criterionPct =
            criterion.maxPoints > 0
              ? Math.round(((scoreEntry.pointsAwarded / criterion.maxPoints) * 100) * 10) / 10
              : 0;

          const res = await this.upsertEvidenceAndRecalculate({
            studentId: params.studentId,
            competencyId: mapping.competencyId,
            courseId: params.courseId,
            evaluatorId: params.evaluatorId,
            sourceType: CompetencySourceType.RUBRIC_CRITERION,
            sourceId: `${params.submissionId}:${criterion.id}`,
            title: `${params.assignmentTitle} — Rubric: ${criterion.title} (${scoreEntry.pointsAwarded}/${criterion.maxPoints})`,
            scorePercentage: criterionPct,
            rubricLevel: `${scoreEntry.pointsAwarded}/${criterion.maxPoints}`,
            achievedStatus: statusFromScorePercentage(criterionPct),
            feedback: scoreEntry.comment || params.feedback || null,
          });
          if (res) results.push(res);
          criteriaHandledCompetencyIds.add(mapping.competencyId);
        }
      }

      // 2. Assignment-level or Rubric-level mappings
      const assignmentOrRubricMappings = await prisma.competencyMapping.findMany({
        where: {
          OR: [
            { assignmentId: params.assignmentId },
            ...(params.rubricId ? [{ rubricId: params.rubricId }] : []),
          ],
        },
        select: { competencyId: true },
        distinct: ['competencyId'],
      });

      for (const mapping of assignmentOrRubricMappings) {
        // Avoid double-counting same submission if criterion already captured this exact competency
        if (criteriaHandledCompetencyIds.has(mapping.competencyId)) continue;

        const res = await this.upsertEvidenceAndRecalculate({
          studentId: params.studentId,
          competencyId: mapping.competencyId,
          courseId: params.courseId,
          evaluatorId: params.evaluatorId,
          sourceType: CompetencySourceType.ASSIGNMENT_SUBMISSION,
          sourceId: params.submissionId,
          title: `Assignment: ${params.assignmentTitle} (${params.score}/${params.maxScore})`,
          scorePercentage: overallPercentage,
          achievedStatus: overallStatus,
          feedback: params.feedback ?? null,
        });
        if (res) results.push(res);
      }

      return results;
    } catch (err) {
      logger.warn('Non-blocking assignment competency evidence recording failed', {
        assignmentId: params.assignmentId,
        submissionId: params.submissionId,
        err,
      });
      return [];
    }
  },

  /**
   * Builds the full student Employability Competency Profile:
   * profiles across all active competencies, strengths, developmentAreas, notYetDemonstrated,
   * chronological skill-development history, and actionable recommendations.
   */
  async getStudentCompetencyDashboardData(studentId: string) {
    const [competencies, profiles, evidences, activeEnrollments] = await Promise.all([
      prisma.competency.findMany({
        where: { isActive: true },
        orderBy: { code: 'asc' },
      }),
      prisma.studentCompetencyProfile.findMany({
        where: { studentId },
      }),
      prisma.competencyEvidence.findMany({
        where: { studentId },
        include: {
          competency: { select: { id: true, code: true, name: true } },
          course: { select: { id: true, title: true } },
          evaluator: { select: { id: true, name: true, role: true } },
        },
        orderBy: [{ evaluatedAt: 'desc' }, { createdAt: 'desc' }],
      }),
      prisma.enrollment.findMany({
        where: { userId: studentId },
        select: { courseId: true, course: { select: { id: true, title: true, programmeId: true } } },
      }),
    ]);

    const profileMap = new Map(profiles.map((p) => [p.competencyId, p]));
    const evidenceByComp = new Map<string, typeof evidences>();
    for (const ev of evidences) {
      const arr = evidenceByComp.get(ev.competencyId) ?? [];
      arr.push(ev);
      evidenceByComp.set(ev.competencyId, arr);
    }

    const enrichedProfiles = competencies.map((comp) => {
      const stored = profileMap.get(comp.id);
      const compEvidences = evidenceByComp.get(comp.id) ?? [];
      const computed = stored
        ? {
            status: stored.status,
            proficiencyScore: stored.proficiencyScore,
            evidenceCount: stored.evidenceCount,
            lastEvaluatedAt: stored.lastEvaluatedAt,
            latestFeedback: stored.latestFeedback,
          }
        : computeCompetencySummaryFromEvidences(compEvidences);

      return {
        competency: {
          ...comp,
          performanceLevels: comp.performanceLevelsJson
            ? JSON.parse(comp.performanceLevelsJson)
            : null,
        },
        status: computed.status,
        proficiencyScore: computed.proficiencyScore,
        evidenceCount: computed.evidenceCount,
        lastEvaluatedAt: computed.lastEvaluatedAt,
        latestFeedback: computed.latestFeedback,
        recentEvidence: compEvidences.slice(0, 5),
      };
    });

    const strengths = enrichedProfiles.filter(
      (p) => p.status === CompetencyStatus.DEMONSTRATED
    );
    const developmentAreas = enrichedProfiles.filter(
      (p) => p.status === CompetencyStatus.DEVELOPING
    );
    const notYetDemonstrated = enrichedProfiles.filter(
      (p) => p.status === CompetencyStatus.NOT_YET_DEMONSTRATED
    );

    // Build actionable recommendations pointing to real mapped courses/assignments/quizzes
    const targetCompetencyIds = [
      ...developmentAreas.map((p) => p.competency.id),
      ...notYetDemonstrated.slice(0, 4).map((p) => p.competency.id),
    ];

    const enrolledCourseIds = activeEnrollments.map((e) => e.courseId);
    let recommendations: Array<{
      competencyId: string;
      competencyName: string;
      status: CompetencyStatus;
      actionTitle: string;
      actionDescription: string;
      courseId: string | null;
      courseTitle: string | null;
      assignmentId: string | null;
      quizId: string | null;
    }> = [];

    if (targetCompetencyIds.length > 0) {
      const candidateMappings = await prisma.competencyMapping.findMany({
        where: {
          competencyId: { in: targetCompetencyIds },
        },
        include: {
          competency: { select: { id: true, name: true, evidenceRequirements: true } },
          course: { select: { id: true, title: true } },
          assignment: {
            select: { id: true, title: true, courseId: true, course: { select: { title: true } } },
          },
          quiz: {
            select: { id: true, title: true, courseId: true, course: { select: { title: true } } },
          },
        },
        take: 25,
      });

      const seenRecKeys = new Set<string>();
      for (const m of candidateMappings) {
        if (seenRecKeys.has(m.competencyId)) continue;
        const resolvedCourseId =
          m.assignment?.courseId || m.quiz?.courseId || m.courseId || null;
        const resolvedCourseTitle =
          m.assignment?.course?.title || m.quiz?.course?.title || m.course?.title || null;
        const isEnrolled = resolvedCourseId ? enrolledCourseIds.includes(resolvedCourseId) : false;

        const profileEntry = enrichedProfiles.find((p) => p.competency.id === m.competencyId);
        const status = profileEntry?.status ?? CompetencyStatus.NOT_YET_DEMONSTRATED;

        let actionTitle = `Build evidence for ${m.competency.name}`;
        let actionDescription = m.competency.evidenceRequirements;

        if (m.assignment) {
          actionTitle = `Complete practical assignment: ${m.assignment.title}`;
          actionDescription = `Submit and score >= 75% on "${m.assignment.title}"${resolvedCourseTitle ? ` in ${resolvedCourseTitle}` : ''} to demonstrate ${m.competency.name}.`;
        } else if (m.quiz) {
          actionTitle = `Pass competency quiz: ${m.quiz.title}`;
          actionDescription = `Achieve >= 75% on "${m.quiz.title}"${resolvedCourseTitle ? ` in ${resolvedCourseTitle}` : ''} to advance from ${status.replace(/_/g, ' ')}.`;
        } else if (m.course) {
          actionTitle = isEnrolled
            ? `Complete mapped assessments in ${m.course.title}`
            : `Explore course: ${m.course.title}`;
        }

        recommendations.push({
          competencyId: m.competencyId,
          competencyName: m.competency.name,
          status,
          actionTitle,
          actionDescription,
          courseId: resolvedCourseId,
          courseTitle: resolvedCourseTitle,
          assignmentId: m.assignmentId,
          quizId: m.quizId,
        });
        seenRecKeys.add(m.competencyId);
      }

      // Fill fallback recommendations for competencies without explicit assessment mappings yet
      for (const compId of targetCompetencyIds) {
        if (seenRecKeys.has(compId) || recommendations.length >= 6) continue;
        const entry = enrichedProfiles.find((p) => p.competency.id === compId);
        if (!entry) continue;
        recommendations.push({
          competencyId: compId,
          competencyName: entry.competency.name,
          status: entry.status,
          actionTitle: `Submit portfolio evidence for ${entry.competency.name}`,
          actionDescription: entry.competency.evidenceRequirements,
          courseId: activeEnrollments[0]?.courseId ?? null,
          courseTitle: activeEnrollments[0]?.course?.title ?? null,
          assignmentId: null,
          quizId: null,
        });
        seenRecKeys.add(compId);
      }
    }

    const overallDemonstratedPct =
      competencies.length > 0
        ? Math.round((strengths.length / competencies.length) * 100)
        : 0;

    return {
      summary: {
        totalCompetencies: competencies.length,
        demonstratedCount: strengths.length,
        developingCount: developmentAreas.length,
        notYetDemonstratedCount: notYetDemonstrated.length,
        overallDemonstratedPct,
        totalEvidenceCount: evidences.length,
      },
      profiles: enrichedProfiles,
      strengths,
      developmentAreas,
      notYetDemonstrated,
      evidences,
      recommendations,
    };
  },

  /**
   * Builds per-student course competency view for a trainer reviewing an enrolled student.
   */
  async getCourseStudentCompetencyReport(courseId: string, studentId: string) {
    const [courseMappings, dashboard] = await Promise.all([
      prisma.competencyMapping.findMany({
        where: {
          OR: [
            { courseId },
            { module: { courseId } },
            { lesson: { module: { courseId } } },
            { assignment: { courseId } },
            { quiz: { courseId } },
            { rubric: { courseId } },
            { rubricCriterion: { rubric: { courseId } } },
          ],
        },
        select: { competencyId: true },
        distinct: ['competencyId'],
      }),
      this.getStudentCompetencyDashboardData(studentId),
    ]);

    const mappedCompetencyIds = new Set(courseMappings.map((m) => m.competencyId));
    const courseRelevantProfiles =
      mappedCompetencyIds.size > 0
        ? dashboard.profiles.filter((p) => mappedCompetencyIds.has(p.competency.id))
        : dashboard.profiles;

    return {
      mappedCompetencyIds: Array.from(mappedCompetencyIds),
      summary: dashboard.summary,
      courseProfiles: courseRelevantProfiles,
      allProfiles: dashboard.profiles,
      evidences: dashboard.evidences.filter(
        (ev) => ev.courseId === courseId || mappedCompetencyIds.has(ev.competencyId)
      ),
    };
  },

  /**
   * Organization-wide Admin Competency Attainment Report filterable by programmeId, departmentId, or courseId.
   */
  async getOrganizationCompetencyReport(filters: {
    programmeId?: string;
    departmentId?: string;
    courseId?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const dateRange = parseDateRange(filters.startDate, filters.endDate);
    const studentWhere: Prisma.UserWhereInput = {
      role: Role.STUDENT,
      ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
      ...(filters.programmeId || filters.courseId
        ? {
            enrollments: {
              some: {
                ...(filters.courseId ? { courseId: filters.courseId } : {}),
                ...(filters.programmeId ? { course: { programmeId: filters.programmeId } } : {}),
              },
            },
          }
        : {}),
    };

    const [competencies, students, profiles, evidences] = await Promise.all([
      prisma.competency.findMany({
        where: { isActive: true },
        orderBy: { code: 'asc' },
      }),
      prisma.user.findMany({
        where: {
          ...studentWhere,
        },
        select: {
          id: true,
          name: true,
          email: true,
          department: { select: { id: true, name: true } },
        },
      }),
      prisma.studentCompetencyProfile.findMany({
        where: {
          student: studentWhere,
          ...(dateRange ? { lastEvaluatedAt: dateRange } : {}),
        },
        include: {
          competency: { select: { id: true, code: true, name: true } },
        },
      }),
      prisma.competencyEvidence.findMany({
        where: {
          student: studentWhere,
          ...(filters.courseId ? { courseId: filters.courseId } : {}),
          ...(dateRange ? { evaluatedAt: dateRange } : {}),
        },
        select: { competencyId: true, sourceType: true, achievedStatus: true },
      }),
    ]);

    const totalStudents = students.length;
    const profilesByComp = new Map<string, typeof profiles>();
    for (const p of profiles) {
      const arr = profilesByComp.get(p.competencyId) ?? [];
      arr.push(p);
      profilesByComp.set(p.competencyId, arr);
    }

    const evidenceCountByComp = new Map<string, number>();
    for (const ev of evidences) {
      evidenceCountByComp.set(
        ev.competencyId,
        (evidenceCountByComp.get(ev.competencyId) ?? 0) + 1
      );
    }

    const rows = competencies.map((comp) => {
      const compProfiles = profilesByComp.get(comp.id) ?? [];
      const demonstratedCount = compProfiles.filter(
        (p) => p.status === CompetencyStatus.DEMONSTRATED
      ).length;
      const developingCount = compProfiles.filter(
        (p) => p.status === CompetencyStatus.DEVELOPING
      ).length;
      const explicitNotYetCount = compProfiles.filter(
        (p) => p.status === CompetencyStatus.NOT_YET_DEMONSTRATED
      ).length;
      const implicitNotYetCount = Math.max(0, totalStudents - compProfiles.length);
      const notYetDemonstratedCount = explicitNotYetCount + implicitNotYetCount;

      const avgProficiency =
        compProfiles.length > 0
          ? Math.round(
              (compProfiles.reduce((s, p) => s + p.proficiencyScore, 0) / compProfiles.length) *
                10
            ) / 10
          : 0;

      const attainmentRate =
        totalStudents > 0 ? Math.round((demonstratedCount / totalStudents) * 100) : 0;

      return {
        competencyId: comp.id,
        code: comp.code,
        name: comp.name,
        totalStudents,
        demonstratedCount,
        developingCount,
        notYetDemonstratedCount,
        attainmentRate,
        avgProficiency,
        evidenceCount: evidenceCountByComp.get(comp.id) ?? 0,
      };
    });

    const totalDemonstratedAssertions = rows.reduce((s, r) => s + r.demonstratedCount, 0);
    const totalDevelopingAssertions = rows.reduce((s, r) => s + r.developingCount, 0);

    return {
      filters,
      summary: {
        totalActiveCompetencies: competencies.length,
        evaluatedStudentsCount: totalStudents,
        totalDemonstratedAssertions,
        totalDevelopingAssertions,
        totalEvidenceRecords: evidences.length,
      },
      competencyBreakdown: rows,
    };
  },

  async notifyStudentCompetencyEvaluation(params: {
    studentId: string;
    competencyName: string;
    achievedStatus: CompetencyStatus;
    feedback?: string | null;
  }) {
    const label = params.achievedStatus.replace(/_/g, ' ');
    await notificationService
      .createNotification({
        recipientId: params.studentId,
        type: NotificationType.COURSE,
        title: `Competency Evaluated: ${params.competencyName}`,
        content: `Your employability competency "${params.competencyName}" has been evaluated as ${label}.${params.feedback ? ` Trainer feedback: ${params.feedback}` : ''}`,
      })
      .catch(() => {});
  },
};
