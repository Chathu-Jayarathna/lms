import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { AttemptStatus, EnrollmentStatus, PublicationStatus, Role } from '@prisma/client';

export const dashboardController = {
  // -------------------------------------------------------------
  // 1. Student Dashboard & Per-Course Progress
  // -------------------------------------------------------------

  async getStudentDashboard(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const userId = user.id;

      // 1. Fetch all student enrollments with published lessons count
      const enrollments = await prisma.enrollment.findMany({
        where: { userId },
        include: {
          course: {
            select: {
              id: true,
              title: true,
              publicationStatus: true,
              instructor: {
                select: { id: true, name: true, email: true },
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
        orderBy: { enrolledAt: 'desc' },
      });

      // 2. Fetch completed published lessons count across all courses
      const totalLessonsCompleted = await prisma.lessonProgress.count({
        where: {
          userId,
          isCompleted: true,
          lesson: {
            publicationStatus: PublicationStatus.PUBLISHED,
          },
        },
      });

      // 3. Fetch evaluated or finished quiz attempts
      const finishedAttempts = await prisma.quizAttempt.findMany({
        where: {
          studentId: userId,
          status: { in: [AttemptStatus.EVALUATED, AttemptStatus.TIMED_OUT] },
        },
        include: {
          quiz: {
            select: {
              id: true,
              title: true,
              courseId: true,
            },
          },
        },
        orderBy: { submittedAt: 'desc' },
      });

      const evaluatedAttempts = finishedAttempts.filter(
        (a) => a.status === AttemptStatus.EVALUATED
      );

      const averageQuizScore =
        evaluatedAttempts.length > 0
          ? Math.round(
              (evaluatedAttempts.reduce((sum, a) => sum + a.percentage, 0) /
                evaluatedAttempts.length) *
                10
            ) / 10
          : 0;

      // 4. Calculate per-course progress summaries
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
                module: { courseId: e.course.id },
                publicationStatus: PublicationStatus.PUBLISHED,
              },
            },
          });

          // Empty courses have 0% progress; otherwise proportional
          const progressPercentage =
            totalPublishedLessons > 0
              ? Math.round((completedCount / totalPublishedLessons) * 100)
              : 0;

          return {
            courseId: e.course.id,
            courseTitle: e.course.title,
            instructor: e.course.instructor,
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
      const inProgressCoursesCount = enrollments.filter(
        (e) => e.status === EnrollmentStatus.ACTIVE
      ).length;

      const overallCompletionRate =
        courseSummaries.length > 0
          ? Math.round(
              courseSummaries.reduce((sum, c) => sum + c.progressPercentage, 0) /
                courseSummaries.length
            )
          : 0;

      // 5. Recent Activity: latest completed lessons and latest quiz submissions
      const recentLessons = await prisma.lessonProgress.findMany({
        where: {
          userId,
          isCompleted: true,
        },
        include: {
          lesson: {
            select: {
              id: true,
              title: true,
              contentType: true,
              module: {
                select: {
                  course: {
                    select: { id: true, title: true },
                  },
                },
              },
            },
          },
        },
        orderBy: { completedAt: 'desc' },
        take: 5,
      });

      const recentQuizActivity = finishedAttempts.slice(0, 5).map((a) => ({
        attemptId: a.id,
        quizId: a.quizId,
        quizTitle: a.quiz.title,
        courseId: a.quiz.courseId,
        percentage: a.percentage,
        status: a.status,
        submittedAt: a.submittedAt,
        isPassed: a.percentage >= 70,
      }));

      ApiResponse.success(res, {
        overview: {
          enrolledCoursesCount,
          completedCoursesCount,
          inProgressCoursesCount,
          totalLessonsCompleted,
          totalQuizzesAttempted: finishedAttempts.length,
          averageQuizScore,
          overallCompletionRate,
        },
        enrolledCourses: courseSummaries,
        recentActivity: {
          completedLessons: recentLessons.map((l) => ({
            lessonId: l.lesson.id,
            lessonTitle: l.lesson.title,
            contentType: l.lesson.contentType,
            courseId: l.lesson.module.course.id,
            courseTitle: l.lesson.module.course.title,
            completedAt: l.completedAt,
          })),
          quizAttempts: recentQuizActivity,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async getStudentCourseProgress(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const user = req.user!;
      const userId = user.id;

      const course = await prisma.course.findUnique({
        where: { id: courseId },
        include: {
          instructor: {
            select: { id: true, name: true, email: true },
          },
          modules: {
            orderBy: { ordering: 'asc' },
            include: {
              lessons: {
                where: { publicationStatus: PublicationStatus.PUBLISHED },
                orderBy: { ordering: 'asc' },
                select: {
                  id: true,
                  title: true,
                  contentType: true,
                  ordering: true,
                },
              },
            },
          },
          quizzes: {
            where: { publicationStatus: PublicationStatus.PUBLISHED },
            select: {
              id: true,
              title: true,
              instructions: true,
              timeLimitMinutes: true,
              maxAttempts: true,
              attempts: {
                where: { studentId: userId },
                orderBy: { attemptNumber: 'desc' },
                select: {
                  id: true,
                  attemptNumber: true,
                  status: true,
                  score: true,
                  maxScore: true,
                  percentage: true,
                  startedAt: true,
                  submittedAt: true,
                },
              },
            },
          },
        },
      });

      if (!course) {
        throw ApiError.notFound(`Course with ID ${courseId} not found.`);
      }

      // Verify student enrollment
      const enrollment = await prisma.enrollment.findUnique({
        where: {
          userId_courseId: {
            userId,
            courseId,
          },
        },
      });

      if (!enrollment || enrollment.status === 'DROPPED') {
        throw ApiError.forbidden(
          'Enrollment required. You must be actively enrolled to view course progress.',
          'ENROLLMENT_REQUIRED'
        );
      }

      // Fetch completed lessons map for this course
      const completedProgressRecords = await prisma.lessonProgress.findMany({
        where: {
          userId,
          isCompleted: true,
          lesson: {
            module: { courseId },
            publicationStatus: PublicationStatus.PUBLISHED,
          },
        },
      });

      const completedLessonsMap = new Map<string, Date | null>();
      for (const rec of completedProgressRecords) {
        completedLessonsMap.set(rec.lessonId, rec.completedAt);
      }

      const totalPublishedLessons = course.modules.reduce(
        (acc, m) => acc + m.lessons.length,
        0
      );
      const completedLessonsCount = completedProgressRecords.length;
      const progressPercentage =
        totalPublishedLessons > 0
          ? Math.round((completedLessonsCount / totalPublishedLessons) * 100)
          : 0;

      // Enrich modules with completion status
      const syllabus = course.modules.map((m) => ({
        id: m.id,
        title: m.title,
        ordering: m.ordering,
        lessons: m.lessons.map((l) => ({
          id: l.id,
          title: l.title,
          contentType: l.contentType,
          ordering: l.ordering,
          isCompleted: completedLessonsMap.has(l.id),
          completedAt: completedLessonsMap.get(l.id) || null,
        })),
      }));

      // Enrich quizzes with attempt stats
      const quizProgress = course.quizzes.map((q) => {
        const attemptsCount = q.attempts.length;
        const evaluatedAttempts = q.attempts.filter((a) => a.status === AttemptStatus.EVALUATED);
        const bestScore =
          evaluatedAttempts.length > 0
            ? Math.max(...evaluatedAttempts.map((a) => a.percentage))
            : null;
        const isPassed = bestScore !== null ? bestScore >= 70 : false;

        return {
          id: q.id,
          title: q.title,
          instructions: q.instructions,
          timeLimitMinutes: q.timeLimitMinutes,
          maxAttempts: q.maxAttempts,
          attemptsUsed: attemptsCount,
          remainingAttempts: Math.max(0, q.maxAttempts - attemptsCount),
          bestScore,
          isPassed,
          attempts: q.attempts,
        };
      });

      ApiResponse.success(res, {
        course: {
          id: course.id,
          title: course.title,
          description: course.description,
          instructor: course.instructor,
        },
        enrollment: {
          enrolledAt: enrollment.enrolledAt,
          status: enrollment.status,
          completedAt: enrollment.completedAt,
        },
        metrics: {
          totalLessons: totalPublishedLessons,
          completedLessons: completedLessonsCount,
          progressPercentage,
          isCompleted: enrollment.status === EnrollmentStatus.COMPLETED || progressPercentage === 100,
        },
        modules: syllabus,
        quizzes: quizProgress,
      });
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 2. Instructor Dashboard & Course Roster Progress
  // -------------------------------------------------------------

  async getInstructorDashboard(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const isInstructor = user.role === Role.INSTRUCTOR;

      const whereCourse = isInstructor ? { instructorId: user.id } : {};

      const courses = await prisma.course.findMany({
        where: whereCourse,
        include: {
          _count: {
            select: { enrollments: true, modules: true, quizzes: true },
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
      });

      const courseIds = courses.map((c) => c.id);

      // Fetch all enrollments across instructor courses
      const enrollments = await prisma.enrollment.findMany({
        where: { courseId: { in: courseIds } },
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
          course: {
            select: { id: true, title: true },
          },
        },
      });

      const uniqueStudentIds = new Set(enrollments.map((e) => e.userId));

      // Fetch all evaluated quiz attempts across instructor courses
      const quizAttempts = await prisma.quizAttempt.findMany({
        where: {
          quiz: { courseId: { in: courseIds } },
          status: AttemptStatus.EVALUATED,
        },
        select: {
          percentage: true,
          studentId: true,
          quizId: true,
        },
      });

      const classAverageQuizScore =
        quizAttempts.length > 0
          ? Math.round(
              (quizAttempts.reduce((sum, a) => sum + a.percentage, 0) / quizAttempts.length) * 10
            ) / 10
          : 0;

      // Compute course summaries and identify learners needing support
      const learnersNeedingSupport: Array<{
        studentId: string;
        studentName: string;
        studentEmail: string;
        courseId: string;
        courseTitle: string;
        progressPercentage: number;
        reason: string;
      }> = [];

      const courseSummaries = await Promise.all(
        courses.map(async (c) => {
          const totalPublishedLessons = c.modules.reduce(
            (acc, m) => acc + m.lessons.length,
            0
          );

          const courseEnrollments = enrollments.filter((e) => e.courseId === c.id);
          const activeCount = courseEnrollments.filter(
            (e) => e.status === EnrollmentStatus.ACTIVE
          ).length;
          const completedCount = courseEnrollments.filter(
            (e) => e.status === EnrollmentStatus.COMPLETED
          ).length;

          // Student progress per enrollment
          let courseTotalProgress = 0;

          for (const e of courseEnrollments) {
            const completedLessons = await prisma.lessonProgress.count({
              where: {
                userId: e.userId,
                isCompleted: true,
                lesson: {
                  module: { courseId: c.id },
                  publicationStatus: PublicationStatus.PUBLISHED,
                },
              },
            });

            const progressPct =
              totalPublishedLessons > 0
                ? Math.round((completedLessons / totalPublishedLessons) * 100)
                : 0;

            courseTotalProgress += progressPct;

            // Transparent criteria for learners needing support:
            // 1. Enrolled > 7 days with zero completed lessons
            const daysEnrolled = (Date.now() - e.enrolledAt.getTime()) / (1000 * 60 * 60 * 24);
            if (daysEnrolled > 7 && completedLessons === 0 && e.status === EnrollmentStatus.ACTIVE) {
              learnersNeedingSupport.push({
                studentId: e.user.id,
                studentName: e.user.name,
                studentEmail: e.user.email,
                courseId: c.id,
                courseTitle: c.title,
                progressPercentage: 0,
                reason: 'ZERO_PROGRESS: Enrolled for more than 7 days with 0 completed lessons.',
              });
            } else if (progressPct < 50 && e.status === EnrollmentStatus.ACTIVE && daysEnrolled > 3) {
              learnersNeedingSupport.push({
                studentId: e.user.id,
                studentName: e.user.name,
                studentEmail: e.user.email,
                courseId: c.id,
                courseTitle: c.title,
                progressPercentage: progressPct,
                reason: `LOW_PROGRESS: Course progress is currently at ${progressPct}% (below 50% threshold).`,
              });
            }
          }

          const avgCompletionPct =
            courseEnrollments.length > 0
              ? Math.round(courseTotalProgress / courseEnrollments.length)
              : 0;

          return {
            courseId: c.id,
            title: c.title,
            publicationStatus: c.publicationStatus,
            totalStudents: courseEnrollments.length,
            activeStudents: activeCount,
            completedStudents: completedCount,
            totalLessons: totalPublishedLessons,
            averageCompletionPercentage: avgCompletionPct,
          };
        })
      );

      const totalEnrollmentsCount = enrollments.length;
      const completedEnrollmentsCount = enrollments.filter(
        (e) => e.status === EnrollmentStatus.COMPLETED
      ).length;
      const activeEnrollmentsCount = enrollments.filter(
        (e) => e.status === EnrollmentStatus.ACTIVE
      ).length;

      const averageCourseCompletion =
        courseSummaries.length > 0
          ? Math.round(
              courseSummaries.reduce((sum, c) => sum + c.averageCompletionPercentage, 0) /
                courseSummaries.length
            )
          : 0;

      ApiResponse.success(res, {
        overview: {
          assignedCoursesCount: courses.length,
          totalEnrollmentsCount,
          uniqueStudentsCount: uniqueStudentIds.size,
          activeEnrollmentsCount,
          completedEnrollmentsCount,
          averageCourseCompletion,
          totalQuizzesCount: courses.reduce((sum, c) => sum + c._count.quizzes, 0),
          totalEvaluatedSubmissions: quizAttempts.length,
          classAverageQuizScore,
        },
        courses: courseSummaries,
        learnersNeedingSupport: learnersNeedingSupport.slice(0, 15),
      });
    } catch (err) {
      next(err);
    }
  },

  async getInstructorCourseProgress(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const user = req.user!;
      const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
      const limit = Math.min(100, Math.max(1, parseInt((req.query.limit as string) || '20', 10)));
      const statusFilter = req.query.status as EnrollmentStatus | undefined;
      const search = (req.query.search as string | undefined)?.trim();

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
            where: { publicationStatus: PublicationStatus.PUBLISHED },
            select: { id: true, title: true },
          },
        },
      });

      if (!course) {
        throw ApiError.notFound(`Course with ID ${courseId} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && course.instructorId !== user.id) {
        throw ApiError.forbidden(
          'You do not have permission to inspect progress for this course.',
          'FORBIDDEN_RESOURCE'
        );
      }

      const totalPublishedLessons = course.modules.reduce(
        (acc, m) => acc + m.lessons.length,
        0
      );

      // Build enrollment query filter
      const whereEnrollment: any = { courseId };
      if (statusFilter) {
        whereEnrollment.status = statusFilter;
      }
      if (search) {
        whereEnrollment.user = {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        };
      }

      const totalCount = await prisma.enrollment.count({ where: whereEnrollment });

      const enrollments = await prisma.enrollment.findMany({
        where: whereEnrollment,
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
        },
        orderBy: { enrolledAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      });

      // Calculate progress and quiz performance for each student in current page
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
            totalPublishedLessons > 0
              ? Math.round((completedLessonsCount / totalPublishedLessons) * 100)
              : 0;

          // Fetch student attempts on course quizzes
          const attempts = await prisma.quizAttempt.findMany({
            where: {
              studentId: e.userId,
              quiz: { courseId },
              status: AttemptStatus.EVALUATED,
            },
            select: {
              quizId: true,
              percentage: true,
            },
          });

          const failedQuizzes = attempts.filter((a) => a.percentage < 70);

          let needsSupport = false;
          let supportReason: string | null = null;

          if (e.status === EnrollmentStatus.ACTIVE) {
            if (progressPercentage < 50) {
              needsSupport = true;
              supportReason = `Low course completion (${progressPercentage}%).`;
            } else if (failedQuizzes.length > 0) {
              needsSupport = true;
              supportReason = `Failed ${failedQuizzes.length} quiz assessment(s) (< 70%).`;
            }
          }

          return {
            studentId: e.user.id,
            name: e.user.name,
            email: e.user.email,
            enrollmentStatus: e.status,
            enrolledAt: e.enrolledAt,
            completedAt: e.completedAt,
            completedLessonsCount,
            totalLessonsCount: totalPublishedLessons,
            progressPercentage,
            quizzesEvaluatedCount: attempts.length,
            needsSupport,
            supportReason,
          };
        })
      );

      // Course-level overview metrics
      const allCourseEnrollments = await prisma.enrollment.findMany({
        where: { courseId },
        select: { status: true },
      });

      const totalStudents = allCourseEnrollments.length;
      const activeStudents = allCourseEnrollments.filter(
        (e) => e.status === EnrollmentStatus.ACTIVE
      ).length;
      const completedStudents = allCourseEnrollments.filter(
        (e) => e.status === EnrollmentStatus.COMPLETED
      ).length;

      const avgCompletion =
        studentRoster.length > 0
          ? Math.round(
              studentRoster.reduce((sum, s) => sum + s.progressPercentage, 0) /
                studentRoster.length
            )
          : 0;

      ApiResponse.success(res, {
        course: {
          id: course.id,
          title: course.title,
          totalPublishedLessons,
        },
        overview: {
          totalStudents,
          activeStudents,
          completedStudents,
          averageCompletionPercentage: avgCompletion,
          learnersNeedingSupportCount: studentRoster.filter((s) => s.needsSupport).length,
        },
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit) || 1,
        },
        students: studentRoster,
      });
    } catch (err) {
      next(err);
    }
  },

  // -------------------------------------------------------------
  // 3. Administrator Global Dashboard
  // -------------------------------------------------------------

  async getAdminDashboard(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      // 1. User aggregates
      const [totalUsers, studentsCount, instructorsCount, adminsCount] = await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { role: Role.STUDENT } }),
        prisma.user.count({ where: { role: Role.INSTRUCTOR } }),
        prisma.user.count({ where: { role: Role.ADMIN } }),
      ]);

      // 2. Programme aggregates
      const [totalProgrammes, activeProgrammes] = await Promise.all([
        prisma.programme.count(),
        prisma.programme.count({ where: { status: 'ACTIVE' } }),
      ]);

      // 3. Course aggregates
      const [totalCourses, publishedCourses, draftCourses, archivedCourses] = await Promise.all([
        prisma.course.count(),
        prisma.course.count({ where: { publicationStatus: PublicationStatus.PUBLISHED } }),
        prisma.course.count({ where: { publicationStatus: PublicationStatus.DRAFT } }),
        prisma.course.count({ where: { publicationStatus: PublicationStatus.ARCHIVED } }),
      ]);

      // 4. Enrollment aggregates
      const [totalEnrollments, activeEnrollments, completedEnrollments, droppedEnrollments] =
        await Promise.all([
          prisma.enrollment.count(),
          prisma.enrollment.count({ where: { status: EnrollmentStatus.ACTIVE } }),
          prisma.enrollment.count({ where: { status: EnrollmentStatus.COMPLETED } }),
          prisma.enrollment.count({ where: { status: EnrollmentStatus.DROPPED } }),
        ]);

      const globalCompletionRate =
        totalEnrollments > 0
          ? Math.round((completedEnrollments / totalEnrollments) * 100)
          : 0;

      // 5. Quiz & Assessment aggregates
      const [totalQuizzes, totalAttempts, evaluatedAttempts] = await Promise.all([
        prisma.quiz.count(),
        prisma.quizAttempt.count(),
        prisma.quizAttempt.findMany({
          where: { status: AttemptStatus.EVALUATED },
          select: { percentage: true },
        }),
      ]);

      const evaluatedCount = evaluatedAttempts.length;
      const averageAssessmentScore =
        evaluatedCount > 0
          ? Math.round(
              (evaluatedAttempts.reduce((sum, a) => sum + a.percentage, 0) / evaluatedCount) * 10
            ) / 10
          : 0;

      const passedAttemptsCount = evaluatedAttempts.filter((a) => a.percentage >= 70).length;
      const passRate =
        evaluatedCount > 0 ? Math.round((passedAttemptsCount / evaluatedCount) * 100) : 0;

      // 6. Recent activity across system
      const [recentEnrollments, recentCompletions, recentSubmissions] = await Promise.all([
        prisma.enrollment.findMany({
          orderBy: { enrolledAt: 'desc' },
          take: 5,
          include: {
            user: { select: { id: true, name: true, email: true } },
            course: { select: { id: true, title: true } },
          },
        }),
        prisma.enrollment.findMany({
          where: { status: EnrollmentStatus.COMPLETED, completedAt: { not: null } },
          orderBy: { completedAt: 'desc' },
          take: 5,
          include: {
            user: { select: { id: true, name: true, email: true } },
            course: { select: { id: true, title: true } },
          },
        }),
        prisma.quizAttempt.findMany({
          where: { status: AttemptStatus.EVALUATED },
          orderBy: { submittedAt: 'desc' },
          take: 5,
          include: {
            student: { select: { id: true, name: true, email: true } },
            quiz: { select: { id: true, title: true } },
          },
        }),
      ]);

      ApiResponse.success(res, {
        users: {
          totalUsers,
          studentsCount,
          instructorsCount,
          adminsCount,
        },
        programmes: {
          totalProgrammes,
          activeProgrammes,
        },
        courses: {
          totalCourses,
          publishedCourses,
          draftCourses,
          archivedCourses,
        },
        enrollments: {
          totalEnrollments,
          activeEnrollments,
          completedEnrollments,
          droppedEnrollments,
          globalCompletionRate,
        },
        assessments: {
          totalQuizzes,
          totalAttempts,
          evaluatedCount,
          averageAssessmentScore,
          passRate,
        },
        recentActivity: {
          enrollments: recentEnrollments.map((e) => ({
            id: e.id,
            studentName: e.user.name,
            courseTitle: e.course.title,
            enrolledAt: e.enrolledAt,
          })),
          completions: recentCompletions.map((c) => ({
            id: c.id,
            studentName: c.user.name,
            courseTitle: c.course.title,
            completedAt: c.completedAt,
          })),
          assessments: recentSubmissions.map((s) => ({
            id: s.id,
            studentName: s.student.name,
            quizTitle: s.quiz.title,
            percentage: s.percentage,
            submittedAt: s.submittedAt,
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  },
};
