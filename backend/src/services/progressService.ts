import { EnrollmentStatus } from '@prisma/client';

export interface CourseModuleInput {
  lessons: Array<{ id: string }>;
}

export interface StudentCourseProgressInput {
  courseId: string;
  courseTitle: string;
  programmeTitle?: string;
  instructor?: { id: string; name: string; email: string };
  status: EnrollmentStatus;
  enrolledAt: Date;
  completedAt: Date | null;
  modules: CourseModuleInput[];
  completedLessonsCount: number;
  quizScores?: number[];
}

export interface CanonicalCourseProgressSummary {
  courseId: string;
  courseTitle: string;
  programmeTitle?: string;
  instructor?: { id: string; name: string; email: string };
  status: EnrollmentStatus;
  enrolledAt: Date;
  completedAt: Date | null;
  totalLessons: number;
  completedLessons: number;
  progressPercentage: number;
  isCompleted: boolean;
  quizzesAttempted: number;
  averageQuizScore?: number;
}

/**
 * Canonical Domain Service for Learner Progress & Completion Metrics.
 * Ensures Student Dashboard, Student Progress Page, and Analytics endpoints
 * use identical lesson-weighted formulas and never skew active completion with DROPPED courses.
 */
export const progressService = {
  buildCourseSummary(input: StudentCourseProgressInput): CanonicalCourseProgressSummary {
    const totalLessons = input.modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0);
    const completedLessons = Number(input.completedLessonsCount) || 0;
    const progressPercentage =
      totalLessons > 0 ? Math.min(100, Math.round((completedLessons / totalLessons) * 100)) : 0;

    const quizScores = input.quizScores || [];
    const quizzesAttempted = quizScores.length;
    const averageQuizScore =
      quizzesAttempted > 0
        ? Math.round((quizScores.reduce((sum, s) => sum + s, 0) / quizzesAttempted) * 10) / 10
        : undefined;

    return {
      courseId: input.courseId,
      courseTitle: input.courseTitle,
      programmeTitle: input.programmeTitle,
      instructor: input.instructor,
      status: input.status,
      enrolledAt: input.enrolledAt,
      completedAt: input.completedAt,
      totalLessons,
      completedLessons,
      progressPercentage,
      isCompleted: input.status === EnrollmentStatus.COMPLETED || progressPercentage >= 100,
      quizzesAttempted,
      averageQuizScore,
    };
  },

  computeAggregateMetrics(summaries: CanonicalCourseProgressSummary[]): {
    activeOrCompleted: CanonicalCourseProgressSummary[];
    enrolledCoursesCount: number;
    completedCoursesCount: number;
    inProgressCoursesCount: number;
    droppedCoursesCount: number;
    totalLessonsAvailable: number;
    activeLessonsCompleted: number;
    overallCompletionRate: number;
  } {
    const droppedCoursesCount = summaries.filter((c) => c.status === EnrollmentStatus.DROPPED).length;
    const activeOrCompleted = summaries.filter((c) => c.status !== EnrollmentStatus.DROPPED);
    const enrolledCoursesCount = activeOrCompleted.length;
    const completedCoursesCount = summaries.filter((c) => c.status === EnrollmentStatus.COMPLETED).length;
    const inProgressCoursesCount = activeOrCompleted.filter((c) => c.status === EnrollmentStatus.ACTIVE).length;

    const totalLessonsAvailable = activeOrCompleted.reduce((acc, c) => acc + c.totalLessons, 0);
    const activeLessonsCompleted = activeOrCompleted.reduce((acc, c) => acc + c.completedLessons, 0);

    const overallCompletionRate =
      totalLessonsAvailable > 0
        ? Math.min(100, Math.round((activeLessonsCompleted / totalLessonsAvailable) * 100))
        : activeOrCompleted.length > 0
          ? Math.round(
              activeOrCompleted.reduce((acc, c) => acc + c.progressPercentage, 0) /
                activeOrCompleted.length
            )
          : 0;

    return {
      activeOrCompleted,
      enrolledCoursesCount,
      completedCoursesCount,
      inProgressCoursesCount,
      droppedCoursesCount,
      totalLessonsAvailable,
      activeLessonsCompleted,
      overallCompletionRate,
    };
  },
};
