import {
  AttemptStatus,
  CompetencyStatus,
  CourseVisibility,
  DifficultyLevel,
  EnrollmentMode,
  EnrollmentStatus,
  LearningGoalStatus,
  LearningGoalType,
  PublicationStatus,
  SubmissionStatus,
} from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { aiService } from './aiService.js';

export interface EligibilityEvaluation {
  isEligible: boolean;
  blockedReasons: string[];
  unmetPrerequisites: Array<{ courseId: string; title: string }>;
}

export interface GoalWithLiveProgress {
  id: string;
  studentId: string;
  title: string;
  description: string | null;
  goalType: LearningGoalType;
  targetCourseId: string | null;
  targetCourseTitle: string | null;
  targetCompetencyId: string | null;
  targetCompetencyName: string | null;
  targetValue: number;
  currentValue: number;
  progressPercentage: number;
  isAchieved: boolean;
  targetDate: Date | null;
  status: LearningGoalStatus;
  createdAt: Date;
}

const DIFFICULTY_RANK: Record<DifficultyLevel, number> = {
  BEGINNER: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3,
};

export const recommendationService = {
  /**
   * Evaluates whether a course is accessible and whether all prerequisites are satisfied
   * for a given learner based strictly on verified database state.
   */
  evaluateCourseEligibility(params: {
    course: {
      id: string;
      title: string;
      publicationStatus: PublicationStatus;
      visibility: CourseVisibility;
      enrollmentMode: EnrollmentMode;
      maxEnrollments: number | null;
      enrollmentDeadline: Date | null;
      prerequisites: string | null;
      programmeId: string | null;
      _count?: { enrollments?: number };
      requiredPrerequisites?: Array<{
        isMandatory: boolean;
        prerequisiteCourse: { id: string; title: string };
      }>;
    };
    completedCourseIds: Set<string>;
    enrolledCourseIds: Set<string>;
    activeCohortProgrammeIds: Set<string>;
    approvedProgrammeIds?: Set<string>;
    hasAnyActiveCohort: boolean;
    allPublishedCoursesByTitle: Array<{ id: string; title: string }>;
    now?: Date;
  }): EligibilityEvaluation {
    const {
      course,
      completedCourseIds,
      enrolledCourseIds,
      activeCohortProgrammeIds,
      approvedProgrammeIds,
      hasAnyActiveCohort,
      allPublishedCoursesByTitle,
      now = new Date(),
    } = params;

    const blockedReasons: string[] = [];
    const unmetPrerequisites: Array<{ courseId: string; title: string }> = [];

    if (course.publicationStatus !== PublicationStatus.PUBLISHED) {
      blockedReasons.push('Course is not published.');
    }

    if (
      approvedProgrammeIds &&
      course.programmeId &&
      !approvedProgrammeIds.has(course.programmeId)
    ) {
      blockedReasons.push('Requires administrator approval for this training programme.');
    }

    if (course.visibility === CourseVisibility.PRIVATE && !enrolledCourseIds.has(course.id)) {
      blockedReasons.push('Private course requires administrator assignment.');
    }

    if (course.enrollmentMode === EnrollmentMode.ADMIN_ONLY) {
      blockedReasons.push('Enrollment is managed strictly by administrators.');
    } else if (course.enrollmentMode === EnrollmentMode.CLOSED) {
      blockedReasons.push('Course enrollment is currently closed.');
    } else if (course.enrollmentMode === EnrollmentMode.COHORT_RESTRICTED) {
      const eligibleCohort = course.programmeId
        ? activeCohortProgrammeIds.has(course.programmeId)
        : hasAnyActiveCohort;
      if (!eligibleCohort) {
        blockedReasons.push('Restricted to members of an eligible training cohort.');
      }
    }

    if (course.enrollmentDeadline && course.enrollmentDeadline < now) {
      blockedReasons.push('Enrollment deadline has passed.');
    }

    const activeEnrollmentCount = course._count?.enrollments ?? 0;
    if (course.maxEnrollments && activeEnrollmentCount >= course.maxEnrollments) {
      blockedReasons.push(`Course capacity full (${activeEnrollmentCount}/${course.maxEnrollments}).`);
    }

    // 1. Structured prerequisite courses
    for (const prereq of course.requiredPrerequisites ?? []) {
      if (prereq.isMandatory && !completedCourseIds.has(prereq.prerequisiteCourse.id)) {
        unmetPrerequisites.push({
          courseId: prereq.prerequisiteCourse.id,
          title: prereq.prerequisiteCourse.title,
        });
      }
    }

    // 2. Legacy text prerequisite matching when an explicit published course title is named
    if (course.prerequisites && course.prerequisites.trim().length >= 8) {
      const prereqTextLower = course.prerequisites.toLowerCase();
      for (const candidate of allPublishedCoursesByTitle) {
        if (
          candidate.id !== course.id &&
          candidate.title.length >= 8 &&
          prereqTextLower.includes(candidate.title.toLowerCase()) &&
          !completedCourseIds.has(candidate.id) &&
          !unmetPrerequisites.some((u) => u.courseId === candidate.id)
        ) {
          unmetPrerequisites.push({
            courseId: candidate.id,
            title: candidate.title,
          });
        }
      }
    }

    if (unmetPrerequisites.length > 0) {
      blockedReasons.push(
        `Requires completion of prerequisite(s): ${unmetPrerequisites.map((p) => p.title).join(', ')}.`
      );
    }

    return {
      isEligible: blockedReasons.length === 0,
      blockedReasons,
      unmetPrerequisites,
    };
  },

  /**
   * Computes live progress against each LearningGoal from verified database records.
   */
  async computeStudentLearningGoals(studentId: string): Promise<GoalWithLiveProgress[]> {
    if (typeof prisma.learningGoal?.findMany !== 'function') {
      return [];
    }

    const [goals, enrollments, lessonProgresses, quizAttempts, compProfiles] = await Promise.all([
      prisma.learningGoal.findMany({
        where: { studentId, status: { not: LearningGoalStatus.ARCHIVED } },
        include: {
          targetCourse: {
            select: {
              id: true,
              title: true,
              modules: {
                where: { publicationStatus: PublicationStatus.PUBLISHED },
                select: {
                  lessons: {
                    where: { publicationStatus: PublicationStatus.PUBLISHED },
                    select: { id: true },
                  },
                },
              },
            },
          },
          targetCompetency: { select: { id: true, name: true, code: true } },
        },
        orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      }),
      prisma.enrollment.findMany({
        where: { userId: studentId, status: { not: EnrollmentStatus.DROPPED } },
        select: { courseId: true, status: true },
      }),
      prisma.lessonProgress.findMany({
        where: { userId: studentId, isCompleted: true },
        select: { lessonId: true, lesson: { select: { module: { select: { courseId: true } } } } },
      }),
      prisma.quizAttempt.findMany({
        where: { studentId, status: AttemptStatus.EVALUATED },
        select: { percentage: true, quiz: { select: { courseId: true } } },
      }),
      prisma.studentCompetencyProfile.findMany({
        where: { studentId },
        select: { competencyId: true, proficiencyScore: true, status: true },
      }),
    ]);

    const enrollmentByCourse = new Map(enrollments.map((e) => [e.courseId, e]));
    const completedLessonIds = new Set(lessonProgresses.map((lp) => lp.lessonId));
    const compProfileMap = new Map(compProfiles.map((cp) => [cp.competencyId, cp]));

    const results: GoalWithLiveProgress[] = [];

    for (const goal of goals) {
      const targetValue = Math.max(1, goal.targetValue || 100);
      let currentValue = 0;

      if (goal.goalType === LearningGoalType.COURSE_COMPLETION && goal.targetCourse) {
        const enrolled = enrollmentByCourse.get(goal.targetCourse.id);
        if (enrolled?.status === EnrollmentStatus.COMPLETED) {
          currentValue = 100;
        } else {
          const courseLessonIds = goal.targetCourse.modules.flatMap((m) =>
            m.lessons.map((l) => l.id)
          );
          if (courseLessonIds.length > 0) {
            const done = courseLessonIds.filter((id) => completedLessonIds.has(id)).length;
            currentValue = Math.round((done / courseLessonIds.length) * 100);
          }
        }
      } else if (
        goal.goalType === LearningGoalType.COMPETENCY_TARGET &&
        goal.targetCompetencyId
      ) {
        const prof = compProfileMap.get(goal.targetCompetencyId);
        currentValue = prof ? Math.round(prof.proficiencyScore) : 0;
      } else if (goal.goalType === LearningGoalType.ASSESSMENT_SCORE) {
        const scopedAttempts = goal.targetCourseId
          ? quizAttempts.filter((qa) => qa.quiz.courseId === goal.targetCourseId)
          : quizAttempts;
        currentValue =
          scopedAttempts.length > 0
            ? Math.round(Math.max(...scopedAttempts.map((a) => a.percentage)))
            : 0;
      } else if (goal.goalType === LearningGoalType.LESSONS_COMPLETED) {
        const scopedLessons = goal.targetCourseId
          ? lessonProgresses.filter((lp) => lp.lesson.module.courseId === goal.targetCourseId)
          : lessonProgresses;
        currentValue = scopedLessons.length;
      } else {
        // CUSTOM goal: measure linked course completion if provided, otherwise overall completed lessons
        if (goal.targetCourse) {
          const courseLessonIds = goal.targetCourse.modules.flatMap((m) =>
            m.lessons.map((l) => l.id)
          );
          const done = courseLessonIds.filter((id) => completedLessonIds.has(id)).length;
          currentValue =
            courseLessonIds.length > 0 ? Math.round((done / courseLessonIds.length) * 100) : 0;
        } else {
          currentValue = Math.min(targetValue, lessonProgresses.length);
        }
      }

      const progressPercentage = Math.min(100, Math.round((currentValue / targetValue) * 100));
      const isAchieved = currentValue >= targetValue || goal.status === LearningGoalStatus.COMPLETED;

      results.push({
        id: goal.id,
        studentId: goal.studentId,
        title: goal.title,
        description: goal.description,
        goalType: goal.goalType,
        targetCourseId: goal.targetCourseId,
        targetCourseTitle: goal.targetCourse?.title ?? null,
        targetCompetencyId: goal.targetCompetencyId,
        targetCompetencyName: goal.targetCompetency?.name ?? null,
        targetValue,
        currentValue,
        progressPercentage,
        isAchieved,
        targetDate: goal.targetDate,
        status: goal.status,
        createdAt: goal.createdAt,
      });
    }

    return results;
  },

  /**
   * Builds the full transparent, rules-based Personalized Learning Path & Recommendation workspace
   * backed strictly by authorized student records and verified course availability/prerequisite rules.
   */
  async getStudentPersonalizationDashboard(
    studentId: string,
    options?: { includeDismissed?: boolean }
  ) {
    const includeDismissed = options?.includeDismissed ?? false;
    const now = new Date();

    const [
      enrollments,
      lessonProgresses,
      quizAttempts,
      assignmentSubmissions,
      bookmarks,
      learningActivities,
      compProfiles,
      compEvidences,
      cohortMemberships,
      publishedCourses,
      learningPaths,
      goals,
      dismissals,
    ] = await Promise.all([
      prisma.enrollment.findMany({
        where: { userId: studentId, status: { not: EnrollmentStatus.DROPPED } },
        include: {
          course: {
            include: {
              programme: { select: { id: true, title: true } },
              competencyMappings: {
                include: { competency: { select: { id: true, name: true, code: true } } },
              },
              modules: {
                where: { publicationStatus: PublicationStatus.PUBLISHED },
                orderBy: { ordering: 'asc' },
                include: {
                  lessons: {
                    where: { publicationStatus: PublicationStatus.PUBLISHED },
                    orderBy: { ordering: 'asc' },
                    select: {
                      id: true,
                      title: true,
                      contentType: true,
                      durationMinutes: true,
                      learningObjectives: true,
                      ordering: true,
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { lastAccessedAt: 'desc' },
      }),
      prisma.lessonProgress.findMany({
        where: { userId: studentId, isCompleted: true },
        select: { lessonId: true, completedAt: true },
      }),
      prisma.quizAttempt.findMany({
        where: {
          studentId,
          status: { in: [AttemptStatus.EVALUATED, AttemptStatus.SUBMITTED, AttemptStatus.TIMED_OUT] },
        },
        include: {
          quiz: {
            select: {
              id: true,
              title: true,
              courseId: true,
              passingPercentage: true,
              maxAttempts: true,
              resultsReleased: true,
              course: { select: { id: true, title: true } },
              competencyMappings: {
                select: { competency: { select: { id: true, name: true } } },
              },
            },
          },
          answers: {
            where: { feedback: { not: null } },
            select: { feedback: true },
          },
        },
        orderBy: { submittedAt: 'desc' },
      }),
      prisma.assignmentSubmission.findMany({
        where: { studentId },
        include: {
          assignment: {
            select: {
              id: true,
              title: true,
              maxScore: true,
              courseId: true,
              allowResubmission: true,
              course: { select: { id: true, title: true } },
              competencyMappings: {
                select: { competency: { select: { id: true, name: true } } },
              },
            },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      prisma.lessonBookmark.findMany({
        where: { userId: studentId },
        include: {
          lesson: { select: { id: true, title: true } },
          course: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.learningActivity.findMany({
        where: { userId: studentId },
        include: {
          course: { select: { id: true, title: true } },
          lesson: { select: { id: true, title: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      prisma.studentCompetencyProfile.findMany({
        where: { studentId },
        include: { competency: true },
      }),
      prisma.competencyEvidence.findMany({
        where: { studentId },
        include: { competency: { select: { id: true, name: true, code: true } } },
        orderBy: { evaluatedAt: 'desc' },
        take: 25,
      }),
      prisma.cohortMember.findMany({
        where: { userId: studentId, status: 'ACTIVE' },
        select: { cohort: { select: { programmeId: true } } },
      }),
      prisma.course.findMany({
        where: { publicationStatus: PublicationStatus.PUBLISHED },
        include: {
          programme: { select: { id: true, title: true } },
          instructor: { select: { id: true, name: true } },
          competencyMappings: {
            include: { competency: { select: { id: true, name: true, code: true } } },
          },
          requiredPrerequisites: {
            include: {
              prerequisiteCourse: { select: { id: true, title: true } },
            },
          },
          _count: {
            select: {
              enrollments: { where: { status: { not: EnrollmentStatus.DROPPED } } },
            },
          },
        },
      }),
      prisma.learningPath.findMany({
        where: { status: PublicationStatus.PUBLISHED },
        include: {
          programme: { select: { id: true, title: true } },
          courses: {
            orderBy: { stepOrder: 'asc' },
            include: {
              course: {
                include: {
                  requiredPrerequisites: {
                    include: {
                      prerequisiteCourse: { select: { id: true, title: true } },
                    },
                  },
                  _count: {
                    select: {
                      enrollments: { where: { status: { not: EnrollmentStatus.DROPPED } } },
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.computeStudentLearningGoals(studentId),
      prisma.recommendationDismissal.findMany({
        where: { studentId },
        orderBy: { dismissedAt: 'desc' },
      }),
    ]);

    const dismissedSet = new Set(dismissals.map((d) => d.recommendationKey));
    const completedLessonIds = new Set(lessonProgresses.map((lp) => lp.lessonId));
    const enrolledCourseIds = new Set(enrollments.map((e) => e.courseId));
    const completedCourseIds = new Set(
      enrollments.filter((e) => e.status === EnrollmentStatus.COMPLETED).map((e) => e.courseId)
    );
    const activeCohortProgrammeIds = new Set(
      cohortMemberships
        .map((cm) => cm.cohort?.programmeId)
        .filter((pid): pid is string => Boolean(pid))
    );
    const hasAnyActiveCohort = cohortMemberships.length > 0;
    const enrolledProgrammeIds = new Set(
      enrollments
        .map((e) => e.course.programmeId)
        .filter((pid): pid is string => Boolean(pid))
    );
    let approvedProgrammeIds: Set<string> | undefined;
    if (typeof (prisma as any).programmeEnrollment?.findMany === 'function') {
      try {
        const progRows = await (prisma as any).programmeEnrollment.findMany({
          where: { studentId, status: 'APPROVED' },
          select: { programmeId: true },
        });
        if (Array.isArray(progRows)) {
          approvedProgrammeIds = new Set(progRows.map((r: any) => r.programmeId));
        }
      } catch {
        approvedProgrammeIds = undefined;
      }
    }

    // Competency status sets
    const developingCompIds = new Set(
      compProfiles
        .filter((p) => p.status === CompetencyStatus.DEVELOPING)
        .map((p) => p.competencyId)
    );
    const notYetCompIds = new Set(
      compProfiles
        .filter((p) => p.status === CompetencyStatus.NOT_YET_DEMONSTRATED)
        .map((p) => p.competencyId)
    );

    // Track weak quizzes & trainer feedback by courseId
    const latestAttemptByQuiz = new Map<string, (typeof quizAttempts)[number]>();
    const attemptCountByQuiz = new Map<string, number>();
    for (const att of quizAttempts) {
      attemptCountByQuiz.set(att.quizId, (attemptCountByQuiz.get(att.quizId) ?? 0) + 1);
      if (!latestAttemptByQuiz.has(att.quizId)) {
        latestAttemptByQuiz.set(att.quizId, att);
      }
    }

    const courseWeakSignals = new Map<string, string>();
    for (const att of latestAttemptByQuiz.values()) {
      if (att.status === AttemptStatus.EVALUATED && (att.quiz.resultsReleased ?? true)) {
        const passThreshold = att.quiz.passingPercentage ?? 70;
        if (att.percentage < passThreshold) {
          courseWeakSignals.set(
            att.quiz.courseId,
            `Scored ${att.percentage}% on "${att.quiz.title}" (passing threshold ${passThreshold}%)`
          );
        }
      }
    }

    // -----------------------------------------------------------------
    // 1. Knowledge-Gap Indicators (Verified Real Data Only)
    // -----------------------------------------------------------------
    const knowledgeGaps: Array<{
      key: string;
      severity: 'HIGH' | 'MEDIUM';
      sourceType: 'ASSESSMENT' | 'ASSIGNMENT' | 'COMPETENCY';
      title: string;
      courseId: string | null;
      courseTitle: string | null;
      metricLabel: string;
      why: string;
      actionUrl: string;
      isDismissed: boolean;
    }> = [];

    for (const att of latestAttemptByQuiz.values()) {
      if (att.status !== AttemptStatus.EVALUATED || !(att.quiz.resultsReleased ?? true)) continue;
      const passPct = att.quiz.passingPercentage ?? 70;
      if (att.percentage < passPct) {
        const key = `GAP:QUIZ:${att.quizId}`;
        knowledgeGaps.push({
          key,
          severity: att.percentage < 50 ? 'HIGH' : 'MEDIUM',
          sourceType: 'ASSESSMENT',
          title: `Assessment Gap: ${att.quiz.title}`,
          courseId: att.quiz.courseId,
          courseTitle: att.quiz.course.title,
          metricLabel: `${att.percentage}% (Target ${passPct}%)`,
          why: `Your latest evaluated attempt scored ${att.percentage}%, below the ${passPct}% passing benchmark in ${att.quiz.course.title}.`,
          actionUrl: `/student/learn/${att.quiz.courseId}`,
          isDismissed: dismissedSet.has(key),
        });
      }
    }

    for (const sub of assignmentSubmissions) {
      if (sub.status === SubmissionStatus.RETURNED) {
        const key = `GAP:ASSIGNMENT:${sub.assignmentId}`;
        knowledgeGaps.push({
          key,
          severity: 'HIGH',
          sourceType: 'ASSIGNMENT',
          title: `Resubmission Requested: ${sub.assignment.title}`,
          courseId: sub.assignment.courseId,
          courseTitle: sub.assignment.course.title,
          metricLabel: 'Returned for revision',
          why: sub.feedback
            ? `Trainer feedback: "${sub.feedback}"`
            : `Your trainer returned "${sub.assignment.title}" for follow-up revision.`,
          actionUrl: `/student/learn/${sub.assignment.courseId}`,
          isDismissed: dismissedSet.has(key),
        });
      } else if (
        sub.status === SubmissionStatus.GRADED &&
        sub.score !== null &&
        sub.score !== undefined &&
        sub.assignment.maxScore > 0
      ) {
        const pct = Math.round((sub.score / sub.assignment.maxScore) * 100);
        if (pct < 70) {
          const key = `GAP:ASSIGNMENT:${sub.assignmentId}`;
          knowledgeGaps.push({
            key,
            severity: pct < 50 ? 'HIGH' : 'MEDIUM',
            sourceType: 'ASSIGNMENT',
            title: `Assignment Score Gap: ${sub.assignment.title}`,
            courseId: sub.assignment.courseId,
            courseTitle: sub.assignment.course.title,
            metricLabel: `${pct}% (${sub.score}/${sub.assignment.maxScore})`,
            why: sub.feedback
              ? `Scored ${pct}%. Trainer note: "${sub.feedback}"`
              : `Scored ${pct}% (${sub.score}/${sub.assignment.maxScore}) on "${sub.assignment.title}".`,
            actionUrl: `/student/learn/${sub.assignment.courseId}`,
            isDismissed: dismissedSet.has(key),
          });
        }
      }
    }

    for (const prof of compProfiles) {
      if (prof.status === CompetencyStatus.DEVELOPING) {
        const key = `GAP:COMPETENCY:${prof.competencyId}`;
        knowledgeGaps.push({
          key,
          severity: prof.proficiencyScore < 50 ? 'HIGH' : 'MEDIUM',
          sourceType: 'COMPETENCY',
          title: `Developing Skill: ${prof.competency.name}`,
          courseId: null,
          courseTitle: null,
          metricLabel: `${Math.round(prof.proficiencyScore)}% proficiency (Target 75%)`,
          why: prof.latestFeedback
            ? `Currently Developing (${Math.round(prof.proficiencyScore)}%). Latest evaluation feedback: "${prof.latestFeedback}"`
            : `Currently Developing at ${Math.round(prof.proficiencyScore)}% based on ${prof.evidenceCount} evidence record(s); >=75% verified mastery required for Demonstrated status.`,
          actionUrl: '/student/progress',
          isDismissed: dismissedSet.has(key),
        });
      }
    }

    // -----------------------------------------------------------------
    // 2. Recommended Next Lessons (Inside Active Enrollments)
    // -----------------------------------------------------------------
    const recommendedNextLessons: Array<{
      key: string;
      lessonId: string;
      lessonTitle: string;
      courseId: string;
      courseTitle: string;
      moduleTitle: string;
      contentType: string;
      durationMinutes: number | null;
      priorityScore: number;
      why: string;
      actionUrl: string;
      isDismissed: boolean;
    }> = [];

    for (const enrollment of enrollments) {
      if (enrollment.status === EnrollmentStatus.COMPLETED) continue;
      const allLessons = enrollment.course.modules.flatMap((m) =>
        m.lessons.map((l) => ({ ...l, moduleTitle: m.title }))
      );
      if (allLessons.length === 0) continue;

      const nextLesson = allLessons.find((l) => !completedLessonIds.has(l.id));
      if (!nextLesson) continue;

      const completedCount = allLessons.filter((l) => completedLessonIds.has(l.id)).length;
      const pct = Math.round((completedCount / allLessons.length) * 100);
      const weakSignal = courseWeakSignals.get(enrollment.courseId);
      const matchedGaps = enrollment.course.competencyMappings
        .filter((m) => developingCompIds.has(m.competencyId) || notYetCompIds.has(m.competencyId))
        .map((m) => m.competency.name);

      const reasons: string[] = [
        `Next sequential lesson in "${enrollment.course.title}" (${completedCount}/${allLessons.length} lessons completed, ${pct}%).`,
      ];
      if (weakSignal) reasons.push(weakSignal);
      if (matchedGaps.length > 0) {
        reasons.push(`Supports skill gap(s): ${[...new Set(matchedGaps)].join(', ')}.`);
      } else if (nextLesson.learningObjectives.length > 0) {
        reasons.push(`Outcome: ${nextLesson.learningObjectives[0]}.`);
      }

      const key = `LESSON:${nextLesson.id}`;
      recommendedNextLessons.push({
        key,
        lessonId: nextLesson.id,
        lessonTitle: nextLesson.title,
        courseId: enrollment.courseId,
        courseTitle: enrollment.course.title,
        moduleTitle: nextLesson.moduleTitle,
        contentType: nextLesson.contentType,
        durationMinutes: nextLesson.durationMinutes,
        priorityScore:
          (enrollment.lastAccessedAt ? 20 : 10) +
          (weakSignal ? 30 : 0) +
          matchedGaps.length * 15,
        why: reasons.join(' '),
        actionUrl: `/student/learn/${enrollment.courseId}/lessons/${nextLesson.id}`,
        isDismissed: dismissedSet.has(key),
      });
    }
    recommendedNextLessons.sort((a, b) => b.priorityScore - a.priorityScore);

    // -----------------------------------------------------------------
    // 3. Revision Recommendations (Weak Quizzes, Trainer Feedback & Bookmarks)
    // -----------------------------------------------------------------
    const revisionRecommendations: Array<{
      key: string;
      sourceType: 'QUIZ_RETAKE' | 'ASSIGNMENT_FEEDBACK' | 'BOOKMARKED_LESSON';
      title: string;
      courseId: string;
      courseTitle: string;
      why: string;
      actionUrl: string;
      isDismissed: boolean;
    }> = [];

    for (const att of latestAttemptByQuiz.values()) {
      if (att.status !== AttemptStatus.EVALUATED || !(att.quiz.resultsReleased ?? true)) continue;
      const passPct = att.quiz.passingPercentage ?? 70;
      const attemptsUsed = attemptCountByQuiz.get(att.quizId) ?? 1;
      if (att.percentage < passPct && attemptsUsed < att.quiz.maxAttempts) {
        const remaining = att.quiz.maxAttempts - attemptsUsed;
        const answerNote = att.answers[0]?.feedback;
        const key = `REVISION:QUIZ:${att.quizId}`;
        revisionRecommendations.push({
          key,
          sourceType: 'QUIZ_RETAKE',
          title: `Revise & Retake: ${att.quiz.title}`,
          courseId: att.quiz.courseId,
          courseTitle: att.quiz.course.title,
          why: `Scored ${att.percentage}% (passing mark ${passPct}%). You have ${remaining} attempt(s) remaining.${answerNote ? ` Question feedback: "${answerNote}"` : ''}`,
          actionUrl: `/student/quizzes/${att.quizId}`,
          isDismissed: dismissedSet.has(key),
        });
      }
    }

    for (const sub of assignmentSubmissions) {
      if (!sub.feedback && sub.status !== SubmissionStatus.RETURNED) continue;
      const pct =
        sub.score !== null && sub.score !== undefined && sub.assignment.maxScore > 0
          ? Math.round((sub.score / sub.assignment.maxScore) * 100)
          : null;
      if (sub.status === SubmissionStatus.RETURNED || (pct !== null && pct < 75)) {
        const key = `REVISION:ASSIGNMENT:${sub.assignmentId}`;
        revisionRecommendations.push({
          key,
          sourceType: 'ASSIGNMENT_FEEDBACK',
          title: `Review Trainer Feedback: ${sub.assignment.title}`,
          courseId: sub.assignment.courseId,
          courseTitle: sub.assignment.course.title,
          why: `${pct !== null ? `Scored ${pct}%. ` : ''}Trainer note: "${sub.feedback || 'Requested revision before final mastery.'}"`,
          actionUrl: `/student/learn/${sub.assignment.courseId}`,
          isDismissed: dismissedSet.has(key),
        });
      }
    }

    for (const bm of bookmarks.slice(0, 5)) {
      if (completedCourseIds.has(bm.courseId)) continue;
      const key = `REVISION:BOOKMARK:${bm.lessonId}`;
      revisionRecommendations.push({
        key,
        sourceType: 'BOOKMARKED_LESSON',
        title: `Revisit Bookmarked Lesson: ${bm.lesson.title}`,
        courseId: bm.courseId,
        courseTitle: bm.course.title,
        why: bm.note
          ? `Bookmarked by you with study note: "${bm.note}".`
          : `Saved in your bookmarks for "${bm.course.title}" revision.`,
        actionUrl: `/student/learn/${bm.courseId}/lessons/${bm.lessonId}`,
        isDismissed: dismissedSet.has(key),
      });
    }

    // -----------------------------------------------------------------
    // 4. Skill-Development Priorities (From Real Competency Profiles & Feedback)
    // -----------------------------------------------------------------
    const skillPriorities = compProfiles
      .filter((p) => p.status !== CompetencyStatus.DEMONSTRATED)
      .sort((a, b) => {
        // Developing skills closest to mastery (or flagged by trainer feedback) first
        if (a.status !== b.status) {
          return a.status === CompetencyStatus.DEVELOPING ? -1 : 1;
        }
        return b.proficiencyScore - a.proficiencyScore;
      })
      .map((p) => {
        const key = `SKILL:${p.competencyId}`;
        const recentEv = compEvidences.find((ev) => ev.competencyId === p.competencyId);
        return {
          key,
          competencyId: p.competencyId,
          code: p.competency.code,
          name: p.competency.name,
          status: p.status,
          proficiencyScore: Math.round(p.proficiencyScore),
          priorityLevel: p.status === CompetencyStatus.DEVELOPING ? 'HIGH' : 'MEDIUM',
          why: p.latestFeedback
            ? `Status ${p.status.replace(/_/g, ' ')} (${Math.round(p.proficiencyScore)}%). Trainer feedback: "${p.latestFeedback}"`
            : recentEv
            ? `Status ${p.status.replace(/_/g, ' ')} based on "${recentEv.title}". Complete mapped assessments >=75% to reach Demonstrated.`
            : `No verified assessment evidence recorded yet. Complete mapped quizzes or practical assignments.`,
          actionUrl: '/student/progress',
          isDismissed: dismissedSet.has(key),
        };
      });

    // -----------------------------------------------------------------
    // 5. Personalized Learning Paths (With Step Readiness & Prerequisite State)
    // -----------------------------------------------------------------
    const courseToPathIds = new Map<string, string[]>();
    for (const lp of learningPaths) {
      for (const step of lp.courses) {
        const arr = courseToPathIds.get(step.courseId) ?? [];
        arr.push(lp.id);
        courseToPathIds.set(step.courseId, arr);
      }
    }

    const allPublishedTitleList = publishedCourses.map((c) => ({ id: c.id, title: c.title }));
    const learningPathNextCourses = new Set<string>();

    const personalizedLearningPaths = learningPaths.map((lp) => {
      let priorRequiredIncomplete = false;
      let nextRecommendedCourseId: string | null = null;

      const steps = lp.courses.map((step) => {
        const isEnrolled = enrolledCourseIds.has(step.courseId);
        const isCompleted = completedCourseIds.has(step.courseId);
        const eligibility = this.evaluateCourseEligibility({
          course: step.course,
          completedCourseIds,
          enrolledCourseIds,
          activeCohortProgrammeIds,
          approvedProgrammeIds,
          hasAnyActiveCohort,
          allPublishedCoursesByTitle: allPublishedTitleList,
          now,
        });

        let stepState:
          | 'COMPLETED'
          | 'IN_PROGRESS'
          | 'READY_TO_START'
          | 'LOCKED_PREREQUISITE'
          | 'UNAVAILABLE';
        let statusReason: string;

        if (isCompleted) {
          stepState = 'COMPLETED';
          statusReason = 'Course completed cleanly.';
        } else if (isEnrolled) {
          stepState = 'IN_PROGRESS';
          statusReason = 'Currently enrolled and active in your curriculum.';
        } else if (priorRequiredIncomplete || eligibility.unmetPrerequisites.length > 0) {
          stepState = 'LOCKED_PREREQUISITE';
          statusReason =
            eligibility.unmetPrerequisites.length > 0
              ? `Complete prerequisite course(s): ${eligibility.unmetPrerequisites.map((p) => p.title).join(', ')}.`
              : 'Complete the earlier required course in this learning path first.';
        } else if (!eligibility.isEligible) {
          stepState = 'UNAVAILABLE';
          statusReason = eligibility.blockedReasons[0] || 'Currently unavailable for self-enrollment.';
        } else {
          stepState = 'READY_TO_START';
          statusReason = 'All prerequisites met and open for immediate enrollment.';
          if (!nextRecommendedCourseId) {
            nextRecommendedCourseId = step.courseId;
            learningPathNextCourses.add(step.courseId);
          }
        }

        if (step.isRequired && !isCompleted) {
          priorRequiredIncomplete = true;
        }

        return {
          stepOrder: step.stepOrder,
          isRequired: step.isRequired,
          courseId: step.course.id,
          courseTitle: step.course.title,
          difficultyLevel: step.course.difficultyLevel,
          estimatedDurationMinutes: step.course.estimatedDurationMinutes,
          stepState,
          statusReason,
          unmetPrerequisites: eligibility.unmetPrerequisites,
        };
      });

      const completedCount = steps.filter((s) => s.stepState === 'COMPLETED').length;
      const inProgressCount = steps.filter((s) => s.stepState === 'IN_PROGRESS').length;
      const progressPercentage =
        steps.length > 0 ? Math.round((completedCount / steps.length) * 100) : 0;

      const whyReasons: string[] = [];
      if (inProgressCount > 0 || completedCount > 0) {
        whyReasons.push(
          `You have completed ${completedCount}/${steps.length} courses (${inProgressCount} active) in this structured track.`
        );
      } else if (lp.programmeId && enrolledProgrammeIds.has(lp.programmeId)) {
        whyReasons.push(`Aligned with your enrolled programme "${lp.programme?.title}".`);
      } else {
        whyReasons.push(
          `${lp.difficultyLevel} career track with ${steps.length} sequenced course(s).`
        );
      }

      return {
        id: lp.id,
        title: lp.title,
        description: lp.description,
        programmeTitle: lp.programme?.title ?? null,
        difficultyLevel: lp.difficultyLevel,
        estimatedHours: lp.estimatedHours,
        completedCount,
        totalCount: steps.length,
        progressPercentage,
        nextRecommendedCourseId,
        why: whyReasons.join(' '),
        steps,
      };
    });

    // -----------------------------------------------------------------
    // 6. Recommended Courses (Strictly Accessible + Prerequisites Met)
    // -----------------------------------------------------------------
    const maxCompletedDifficulty = enrollments
      .filter((e) => e.status === EnrollmentStatus.COMPLETED)
      .reduce(
        (max, e) => Math.max(max, DIFFICULTY_RANK[e.course.difficultyLevel] ?? 1),
        1
      );

    // Block courses that sit behind an incomplete required learning path step as well
    const blockedByPathOrderCourseIds = new Set<string>();
    for (const lp of personalizedLearningPaths) {
      for (const st of lp.steps) {
        if (st.stepState === 'LOCKED_PREREQUISITE') {
          blockedByPathOrderCourseIds.add(st.courseId);
        }
      }
    }

    const recommendedCourses: Array<{
      key: string;
      courseId: string;
      title: string;
      category: string | null;
      difficultyLevel: DifficultyLevel;
      estimatedDurationMinutes: number | null;
      programmeTitle: string | null;
      instructorName: string;
      relevanceScore: number;
      matchedCompetencies: string[];
      why: string;
      actionUrl: string;
      isDismissed: boolean;
    }> = [];

    for (const course of publishedCourses) {
      if (enrolledCourseIds.has(course.id)) continue;
      if (blockedByPathOrderCourseIds.has(course.id)) continue;

      const eligibility = this.evaluateCourseEligibility({
        course,
        completedCourseIds,
        enrolledCourseIds,
        activeCohortProgrammeIds,
        approvedProgrammeIds,
        hasAnyActiveCohort,
        allPublishedCoursesByTitle: allPublishedTitleList,
        now,
      });

      if (!eligibility.isEligible) {
        // Never recommend inaccessible courses or courses with unmet prerequisites
        continue;
      }

      let relevanceScore = 10;
      const reasons: string[] = [];
      const matchedCompetencies: string[] = [];

      if (learningPathNextCourses.has(course.id)) {
        relevanceScore += 40;
        reasons.push('Next unlocked step in your active learning path.');
      }

      for (const mapping of course.competencyMappings) {
        if (developingCompIds.has(mapping.competencyId)) {
          relevanceScore += 25;
          matchedCompetencies.push(mapping.competency.name);
        } else if (notYetCompIds.has(mapping.competencyId)) {
          relevanceScore += 15;
          matchedCompetencies.push(mapping.competency.name);
        }
      }

      if (matchedCompetencies.length > 0) {
        reasons.push(
          `Targets skill priority: ${[...new Set(matchedCompetencies)].join(', ')}.`
        );
      }

      if (course.programmeId && enrolledProgrammeIds.has(course.programmeId)) {
        relevanceScore += 15;
        reasons.push(`Part of your enrolled programme "${course.programme?.title}".`);
      }

      const prereqTitles = course.requiredPrerequisites.map((p) => p.prerequisiteCourse.title);
      if (prereqTitles.length > 0) {
        relevanceScore += 15;
        reasons.push(`Prerequisites satisfied (${prereqTitles.join(', ')}).`);
      }

      const courseRank = DIFFICULTY_RANK[course.difficultyLevel] ?? 1;
      if (courseRank === Math.min(3, maxCompletedDifficulty + 1) && completedCourseIds.size > 0) {
        relevanceScore += 10;
        reasons.push(`Natural ${course.difficultyLevel.toLowerCase()} progression.`);
      }

      if (reasons.length === 0) {
        reasons.push(
          `Open ${course.difficultyLevel.toLowerCase()} course aligned with ${course.learningObjectives[0] || course.category || 'employability foundations'}.`
        );
      }

      const key = `COURSE:${course.id}`;
      recommendedCourses.push({
        key,
        courseId: course.id,
        title: course.title,
        category: course.category,
        difficultyLevel: course.difficultyLevel,
        estimatedDurationMinutes: course.estimatedDurationMinutes,
        programmeTitle: course.programme?.title ?? null,
        instructorName: course.instructor?.name || 'TGL Trainer',
        relevanceScore,
        matchedCompetencies: [...new Set(matchedCompetencies)],
        why: reasons.join(' '),
        actionUrl: `/student/courses/${course.id}`,
        isDismissed: dismissedSet.has(key),
      });
    }
    recommendedCourses.sort((a, b) => b.relevanceScore - a.relevanceScore);

    const filterVisible = <T extends { isDismissed: boolean }>(items: T[]) =>
      includeDismissed ? items : items.filter((item) => !item.isDismissed);

    return {
      summary: {
        activeEnrollmentsCount: enrollments.filter((e) => e.status === EnrollmentStatus.ACTIVE).length,
        completedCoursesCount: completedCourseIds.size,
        nextLessonsCount: filterVisible(recommendedNextLessons).length,
        recommendedCoursesCount: filterVisible(recommendedCourses).length,
        knowledgeGapsCount: filterVisible(knowledgeGaps).length,
        revisionItemsCount: filterVisible(revisionRecommendations).length,
        activeGoalsCount: goals.filter((g) => !g.isAchieved).length,
        achievedGoalsCount: goals.filter((g) => g.isAchieved).length,
        dismissedCount: dismissals.length,
        recentActivitiesCount: learningActivities.length,
      },
      recommendedNextLessons: filterVisible(recommendedNextLessons),
      recommendedCourses: filterVisible(recommendedCourses),
      personalizedLearningPaths,
      knowledgeGaps: filterVisible(knowledgeGaps),
      skillPriorities: filterVisible(skillPriorities),
      revisionRecommendations: filterVisible(revisionRecommendations),
      learningGoals: goals,
      dismissals,
    };
  },

  /**
   * Generates a validated study-coach summary grounded strictly in real platform recommendations.
   * Uses local Ollama via aiService only when healthy; never calls any paid recommendation API
   * and falls back cleanly to a deterministic rules-based coaching brief.
   */
  async generateValidatedAiStudyBrief(studentId: string) {
    const dashboard = await this.getStudentPersonalizationDashboard(studentId, {
      includeDismissed: false,
    });

    const topNextLesson = dashboard.recommendedNextLessons[0];
    const topCourse = dashboard.recommendedCourses[0];
    const topGap = dashboard.knowledgeGaps[0];
    const topRevision = dashboard.revisionRecommendations[0];

    const deterministicBullets: string[] = [];
    if (topGap) deterministicBullets.push(`Priority Gap: ${topGap.title} — ${topGap.why}`);
    if (topRevision) deterministicBullets.push(`Recommended Revision: ${topRevision.title} — ${topRevision.why}`);
    if (topNextLesson) deterministicBullets.push(`Next Lesson: ${topNextLesson.lessonTitle} in ${topNextLesson.courseTitle} — ${topNextLesson.why}`);
    if (topCourse) deterministicBullets.push(`Eligible Next Course: ${topCourse.title} — ${topCourse.why}`);
    if (deterministicBullets.length === 0) {
      deterministicBullets.push(
        `All active recommendations are clear (${dashboard.summary.completedCoursesCount} course(s) completed, ${dashboard.summary.achievedGoalsCount} learning goal(s) achieved). Explore the Course Catalogue or set a new learning goal.`
      );
    }

    let source: 'RULES_ENGINE' | 'AI_ASSISTED' = 'RULES_ENGINE';
    let narrative = deterministicBullets.join('\n• ');
    if (deterministicBullets.length > 0) {
      narrative = `• ${narrative}`;
    }

    try {
      const withTimeout = <T>(p: Promise<T>, ms: number): Promise<T> =>
        Promise.race([
          p,
          new Promise<T>((_resolve, reject) => setTimeout(() => reject(new Error('AI brief timeout')), ms)),
        ]);

      const health = await withTimeout(aiService.checkProviderHealth(), 1500);
      if (health.isHealthy) {
        const prompt = [
          'Summarize the following verified learner study plan into 3 concise encouraging sentences without inventing any scores or courses:',
          ...deterministicBullets,
        ].join('\n');
        const aiText = await withTimeout(
          aiService.callProvider([
            {
              role: 'system',
              content: 'You are an honest academic advisor. Only cite the exact numbers and titles given.',
            },
            { role: 'user', content: prompt },
          ]),
          3000
        );
        if (aiText && aiText.trim().length > 20) {
          source = 'AI_ASSISTED';
          narrative = aiText.trim();
        }
      }
    } catch {
      // Safe deterministic fallback preserved
    }

    return {
      source,
      narrative,
      bullets: deterministicBullets,
      generatedAt: new Date().toISOString(),
    };
  },
};
