import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import {
  AccountStatus,
  CourseApprovalStatus,
  CourseVisibility,
  DifficultyLevel,
  EnrollmentStatus,
  NotificationType,
  PublicationStatus,
  Role,
} from '@prisma/client';
import { logger } from '../utils/logger.js';
import { notificationService } from '../services/notificationService.js';
import { readCache } from '../utils/ttlCache.js';
import { env } from '../config/env.js';
import {
  assertStudentProgrammeApprovalForCourse,
  evaluateCourseAccess,
  getAssignedProgrammeIdsForTrainer,
  isAssignedProgrammeTrainer,
  validateEntityIdParam,
} from '../services/courseAccessService.js';
import { canManageCourse } from '../utils/trainerAuth.js';

export type CourseLifecycleStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'REVISION_REQUIRED'
  | 'UNPUBLISHED'
  | 'ARCHIVED';

function computeCourseLifecycleStatus(course: {
  publicationStatus?: PublicationStatus | null;
  approvalStatus?: CourseApprovalStatus | null;
  lastPublishedAt?: Date | null;
}): CourseLifecycleStatus {
  if (course.publicationStatus === PublicationStatus.ARCHIVED) return 'ARCHIVED';
  if (course.publicationStatus === PublicationStatus.PUBLISHED) return 'PUBLISHED';
  if (course.approvalStatus === CourseApprovalStatus.PENDING_REVIEW) return 'PENDING_APPROVAL';
  if (course.approvalStatus === CourseApprovalStatus.CHANGES_REQUESTED) return 'REVISION_REQUIRED';
  if (course.approvalStatus === CourseApprovalStatus.REJECTED) return 'REJECTED';
  if (course.approvalStatus === CourseApprovalStatus.APPROVED) {
    return course.lastPublishedAt ? 'UNPUBLISHED' : 'APPROVED';
  }
  return course.lastPublishedAt ? 'UNPUBLISHED' : 'DRAFT';
}

function formatCertificationAlignment(course: {
  examCode?: string | null;
  certificationTitle?: string | null;
}): string {
  const code = course.examCode?.trim();
  const title = course.certificationTitle?.trim();
  if (code && title) {
    return title.toLowerCase().startsWith(code.toLowerCase()) ? title : `${code} — ${title}`;
  }
  return code || title || 'General Employability Track';
}

async function recordCourseReviewEvent(params: {
  courseId: string;
  actorId?: string | null;
  actorName?: string | null;
  actorRole?: Role | null;
  action: string;
  fromApprovalStatus: CourseApprovalStatus;
  toApprovalStatus: CourseApprovalStatus;
  fromPublicationStatus: PublicationStatus;
  toPublicationStatus: PublicationStatus;
  comments?: string | null;
}) {
  if (typeof (prisma as any).courseReviewHistory?.create !== 'function') return null;
  try {
    return await (prisma as any).courseReviewHistory.create({
      data: {
        courseId: params.courseId,
        actorId: params.actorId ?? null,
        actorName: params.actorName ?? null,
        actorRole: params.actorRole ?? null,
        action: params.action,
        fromApprovalStatus: params.fromApprovalStatus,
        toApprovalStatus: params.toApprovalStatus,
        fromPublicationStatus: params.fromPublicationStatus,
        toPublicationStatus: params.toPublicationStatus,
        comments: params.comments ?? null,
      },
    });
  } catch {
    return null;
  }
}

async function computeCourseReadinessSummary(course: {
  id: string;
  title?: string;
  description?: string;
  programmeId?: string | null;
  examCode?: string | null;
  learningObjectives?: string[];
}) {
  const [modulesList, assessmentsCount, assignmentsCount] = await Promise.all([
    typeof prisma.module?.findMany === 'function'
      ? prisma.module.findMany({
          where: { courseId: course.id },
          select: { id: true, title: true, _count: { select: { lessons: true } } },
        })
      : Promise.resolve([] as Array<{ id: string; title: string; _count?: { lessons: number } }>),
    typeof prisma.quiz?.count === 'function'
      ? prisma.quiz.count({ where: { courseId: course.id } })
      : Promise.resolve(0),
    typeof (prisma as any).assignment?.count === 'function'
      ? (prisma as any).assignment.count({ where: { courseId: course.id } })
      : Promise.resolve(0),
  ]);

  const modulesCount = Array.isArray(modulesList) ? modulesList.length : await prisma.module.count({ where: { courseId: course.id } });
  const lessonsCount = Array.isArray(modulesList) && modulesList.length > 0
    ? modulesList.reduce((acc, m) => acc + (m._count?.lessons ?? 0), 0)
    : await prisma.lesson.count({ where: { module: { courseId: course.id } } });

  const emptyModuleTitles = Array.isArray(modulesList)
    ? modulesList.filter((m) => (m._count?.lessons ?? 0) === 0).map((m) => m.title)
    : [];

  const resourcesCount =
    typeof prisma.lessonResource?.count === 'function'
      ? await prisma.lessonResource.count({ where: { lesson: { module: { courseId: course.id } } } })
      : 0;

  const hasLearningObjectives = Array.isArray(course.learningObjectives) && course.learningObjectives.length > 0;
  const totalAssessments = assessmentsCount + assignmentsCount;

  const errors: string[] = [];
  if (!course.title || course.title.trim().length < 3) errors.push('Course title is missing.');
  if (!course.description || course.description.trim().length < 10) errors.push('Course description must be at least 10 characters.');
  if (modulesCount === 0) errors.push('Add at least one curriculum module.');
  if (lessonsCount === 0) errors.push('Add at least one lesson with learning content.');
  if (emptyModuleTitles.length > 0) {
    errors.push(`Every module must include at least one lesson (empty: ${emptyModuleTitles.join(', ')}).`);
  }

  const warnings: string[] = [];
  if (!course.programmeId) warnings.push('Assign course to an existing Programme for structured catalogue organization.');
  if (!hasLearningObjectives) warnings.push('Add measurable learning objectives before publication.');
  if (modulesCount > 0 && modulesCount < 5) warnings.push(`Recommended 5–10 modules for full certification depth (currently ${modulesCount}).`);
  if (totalAssessments === 0) warnings.push('Add at least one quiz or practical assignment before publication.');

  return {
    titleOk: Boolean(course.title && course.title.trim().length >= 3),
    descriptionOk: Boolean(course.description && course.description.trim().length >= 10),
    hasProgramme: Boolean(course.programmeId),
    hasCertificationAlignment: Boolean(course.examCode),
    hasLearningObjectives,
    modulesCount,
    lessonsCount,
    emptyModulesCount: emptyModuleTitles.length,
    assessmentsCount: totalAssessments,
    resourcesCount,
    recommendedModuleRangeMet: modulesCount >= 5 && modulesCount <= 10,
    isSubmittable: errors.length === 0,
    errors,
    warnings,
  };
}

function parseOptionalDate(val?: string | null): Date | null | undefined {
  if (val === undefined) return undefined;
  if (val === null || val === '') return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) {
    throw ApiError.badRequest(`Invalid date format: "${val}".`, 'INVALID_DATE');
  }
  return d;
}

async function createCourseVersionSnapshot(
  courseId: string,
  actorId: string,
  summaryNote?: string
) {
  if (typeof prisma.courseVersion?.create !== 'function') return null;

  const fullCourse = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      modules: {
        orderBy: { ordering: 'asc' },
        include: {
          lessons: {
            orderBy: { ordering: 'asc' },
            include: { resources: { orderBy: { ordering: 'asc' } } },
          },
          quizzes: { select: { id: true, title: true, publicationStatus: true } },
        },
      },
      quizzes: { select: { id: true, title: true, publicationStatus: true } },
    },
  });
  if (!fullCourse) return null;

  const latestVersion = await prisma.courseVersion.findFirst({
    where: { courseId },
    orderBy: { versionNumber: 'desc' },
    select: { versionNumber: true },
  });
  const nextVersionNumber = Math.max(fullCourse.version ?? 1, (latestVersion?.versionNumber ?? 0) + 1);

  const snapshot = await prisma.$transaction(async (tx) => {
    const ver = await tx.courseVersion.create({
      data: {
        courseId,
        versionNumber: nextVersionNumber,
        title: fullCourse.title,
        summaryNote: summaryNote || `Version ${nextVersionNumber} snapshot`,
        createdById: actorId,
        snapshotJson: JSON.stringify({
          title: fullCourse.title,
          description: fullCourse.description,
          category: fullCourse.category,
          difficultyLevel: fullCourse.difficultyLevel,
          learningObjectives: fullCourse.learningObjectives,
          prerequisites: fullCourse.prerequisites,
          estimatedDurationMinutes: fullCourse.estimatedDurationMinutes,
          visibility: fullCourse.visibility,
          enrollmentMode: fullCourse.enrollmentMode,
          publicationStatus: fullCourse.publicationStatus,
          modulesCount: fullCourse.modules?.length ?? 0,
          modules: (fullCourse.modules ?? []).map((m) => ({
            id: m.id,
            title: m.title,
            ordering: m.ordering,
            lessonsCount: m.lessons?.length ?? 0,
          })),
        }),
      },
    });
    await tx.course.update({
      where: { id: courseId },
      data: { version: nextVersionNumber },
    });
    return ver;
  });

  return snapshot;
}

export const courseController = {
  async listCourseCategories(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user;
      const whereClause: Record<string, unknown> = {
        category: { not: null },
      };
      if (!user) {
        whereClause.publicationStatus = PublicationStatus.PUBLISHED;
        whereClause.approvalStatus = {
          notIn: [
            CourseApprovalStatus.PENDING_REVIEW,
            CourseApprovalStatus.REJECTED,
            CourseApprovalStatus.CHANGES_REQUESTED,
          ],
        };
        whereClause.visibility = CourseVisibility.PUBLIC;
      } else if (user.role === Role.STUDENT) {
        whereClause.publicationStatus = PublicationStatus.PUBLISHED;
        whereClause.approvalStatus = {
          notIn: [
            CourseApprovalStatus.PENDING_REVIEW,
            CourseApprovalStatus.REJECTED,
            CourseApprovalStatus.CHANGES_REQUESTED,
          ],
        };
      }

      const courses = await prisma.course.findMany({
        where: whereClause,
        select: { category: true },
      });

      const counts = new Map<string, number>();
      for (const c of courses) {
        const trimmed = c.category?.trim();
        if (!trimmed) continue;
        counts.set(trimmed, (counts.get(trimmed) ?? 0) + 1);
      }

      const categories = Array.from(counts.entries())
        .map(([name, courseCount]) => ({ name, courseCount }))
        .sort((a, b) => a.name.localeCompare(b.name));

      ApiResponse.success(res, { categories });
    } catch (err) {
      next(err);
    }
  },

  async getCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        search,
        programmeId,
        instructorId,
        examCode,
        category,
        certificationLevel,
        certificationType,
        microsoftOnly,
        approvedOnly,
        difficultyLevel,
        visibility,
        approvalStatus,
        publicationStatus,
        lifecycleStatus,
        submittedFrom,
        submittedTo,
        sortBy = 'newest',
        page = 1,
        limit = 10,
      } = req.query as {
        search?: string;
        programmeId?: string;
        instructorId?: string;
        examCode?: string;
        category?: string;
        certificationLevel?: string;
        certificationType?: string;
        microsoftOnly?: string;
        approvedOnly?: string;
        difficultyLevel?: DifficultyLevel;
        visibility?: CourseVisibility;
        approvalStatus?: CourseApprovalStatus;
        publicationStatus?: PublicationStatus;
        lifecycleStatus?: CourseLifecycleStatus;
        submittedFrom?: string;
        submittedTo?: string;
        sortBy?: 'newest' | 'examCode' | 'title' | 'duration';
        page?: number;
        limit?: number;
      };

      const user = req.user;
      const pageNum = Math.max(1, Number(page) || 1);
      const limitNum = Math.min(100, Math.max(1, Number(limit) || 10));
      const skip = (pageNum - 1) * limitNum;

      // Base query building
      const whereClause: Record<string, unknown> = {};
      const andClauses: Record<string, unknown>[] = [];

      // Role-based visibility (students & public strictly see published discovery courses; pending/rejected/changes-requested hidden)
      if (!user || user.role === Role.STUDENT) {
        whereClause.publicationStatus = PublicationStatus.PUBLISHED;
        whereClause.approvalStatus =
          approvedOnly === 'true'
            ? CourseApprovalStatus.APPROVED
            : {
                notIn: [
                  CourseApprovalStatus.PENDING_REVIEW,
                  CourseApprovalStatus.REJECTED,
                  CourseApprovalStatus.CHANGES_REQUESTED,
                ],
              };
        if (!user) {
          whereClause.visibility = CourseVisibility.PUBLIC;
        } else {
          let cohortProgIds: string[] = [];
          if (typeof prisma.cohortMember?.findMany === 'function') {
            try {
              const memberships = await prisma.cohortMember.findMany({
                where: { userId: user.id, status: 'ACTIVE' },
                select: { cohort: { select: { programmeId: true } } },
              });
              cohortProgIds = memberships
                .map((m) => m.cohort?.programmeId)
                .filter((pid): pid is string => Boolean(pid));
            } catch {
              // Ignore in mocked unit tests
            }
          }
          andClauses.push({
            OR: [
              { visibility: CourseVisibility.PUBLIC },
              { enrollments: { some: { userId: user.id, status: { not: EnrollmentStatus.DROPPED } } } },
              ...(cohortProgIds.length > 0
                ? [{ visibility: CourseVisibility.COHORT_ONLY, programmeId: { in: cohortProgIds } }]
                : []),
            ],
          });
        }
      } else if (user.role === Role.INSTRUCTOR) {
        const assignedProgIds = await getAssignedProgrammeIdsForTrainer(user.id);
        if (publicationStatus) {
          whereClause.publicationStatus = publicationStatus;
          if (publicationStatus !== PublicationStatus.PUBLISHED) {
            andClauses.push({
              OR: [
                { instructorId: user.id },
                ...(assignedProgIds.length > 0 ? [{ programmeId: { in: assignedProgIds } }] : []),
              ],
            });
          }
        } else {
          // Instructors see published courses OR courses they own / are assigned to via programme
          andClauses.push({
            OR: [
              { publicationStatus: PublicationStatus.PUBLISHED },
              { instructorId: user.id },
              ...(assignedProgIds.length > 0 ? [{ programmeId: { in: assignedProgIds } }] : []),
            ],
          });
        }
      } else if (user.role === Role.ADMIN) {
        if (publicationStatus) {
          whereClause.publicationStatus = publicationStatus;
        }
      }

      if (programmeId) {
        whereClause.programmeId = programmeId;
      }

      if (instructorId) {
        whereClause.instructorId = instructorId;
      }

      if (examCode) {
        andClauses.push({
          OR: [
            { examCode: { equals: examCode, mode: 'insensitive' } },
            { code: { equals: examCode, mode: 'insensitive' } },
          ],
        });
      }

      if (category) {
        whereClause.category = { contains: category, mode: 'insensitive' };
      }

      if (certificationLevel) {
        whereClause.certificationLevel = certificationLevel;
      }

      if (certificationType) {
        whereClause.certificationType = certificationType;
      }

      if (microsoftOnly === 'true') {
        whereClause.isMicrosoftAligned = true;
      }

      if (difficultyLevel) {
        whereClause.difficultyLevel = difficultyLevel;
      }

      if (visibility && user && (user.role === Role.ADMIN || user.role === Role.INSTRUCTOR)) {
        whereClause.visibility = visibility;
      }

      if (approvalStatus && user && (user.role === Role.ADMIN || user.role === Role.INSTRUCTOR)) {
        whereClause.approvalStatus = approvalStatus;
      }

      if (lifecycleStatus && user && (user.role === Role.ADMIN || user.role === Role.INSTRUCTOR)) {
        if (lifecycleStatus === 'ARCHIVED') {
          whereClause.publicationStatus = PublicationStatus.ARCHIVED;
        } else if (lifecycleStatus === 'PUBLISHED') {
          whereClause.publicationStatus = PublicationStatus.PUBLISHED;
        } else if (lifecycleStatus === 'PENDING_APPROVAL') {
          whereClause.publicationStatus = PublicationStatus.DRAFT;
          whereClause.approvalStatus = CourseApprovalStatus.PENDING_REVIEW;
        } else if (lifecycleStatus === 'REVISION_REQUIRED') {
          whereClause.publicationStatus = PublicationStatus.DRAFT;
          whereClause.approvalStatus = CourseApprovalStatus.CHANGES_REQUESTED;
        } else if (lifecycleStatus === 'REJECTED') {
          whereClause.publicationStatus = PublicationStatus.DRAFT;
          whereClause.approvalStatus = CourseApprovalStatus.REJECTED;
        } else if (lifecycleStatus === 'APPROVED') {
          whereClause.publicationStatus = PublicationStatus.DRAFT;
          whereClause.approvalStatus = CourseApprovalStatus.APPROVED;
          whereClause.lastPublishedAt = null;
        } else if (lifecycleStatus === 'UNPUBLISHED') {
          whereClause.publicationStatus = PublicationStatus.DRAFT;
          whereClause.lastPublishedAt = { not: null };
        } else if (lifecycleStatus === 'DRAFT') {
          whereClause.publicationStatus = PublicationStatus.DRAFT;
          whereClause.approvalStatus = CourseApprovalStatus.NONE;
          whereClause.lastPublishedAt = null;
        }
      }

      if ((submittedFrom || submittedTo) && user && (user.role === Role.ADMIN || user.role === Role.INSTRUCTOR)) {
        const dateFilter: Record<string, Date> = {};
        if (submittedFrom) {
          const fromDate = parseOptionalDate(submittedFrom);
          if (fromDate) dateFilter.gte = fromDate;
        }
        if (submittedTo) {
          const rawTo = submittedTo.length === 10 ? `${submittedTo}T23:59:59.999Z` : submittedTo;
          const toDate = parseOptionalDate(rawTo);
          if (toDate) dateFilter.lte = toDate;
        }
        if (Object.keys(dateFilter).length > 0) {
          whereClause.submittedForApprovalAt = dateFilter;
        }
      }

      if (search) {
        andClauses.push({
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
            { category: { contains: search, mode: 'insensitive' } },
            { examCode: { contains: search, mode: 'insensitive' } },
            { code: { contains: search, mode: 'insensitive' } },
            { certificationTitle: { contains: search, mode: 'insensitive' } },
          ],
        });
      }

      if (andClauses.length > 0) {
        whereClause.AND = andClauses;
      }

      const canUseCatalogueCache =
        env.NODE_ENV !== 'test' && (!user || user.role === Role.STUDENT);
      const cacheKey = `courses:${user?.id || 'ANON'}:${user?.role || 'ANON'}:${JSON.stringify(req.query)}`;
      if (canUseCatalogueCache) {
        const cached = readCache.get<{ items: unknown[]; total: number; page: number; limit: number }>(cacheKey);
        if (cached) {
          ApiResponse.paginated(res, cached.items, cached.total, cached.page, cached.limit);
          return;
        }
      }

      let orderByClause: Array<Record<string, string>> = [{ createdAt: 'desc' }];
      if (sortBy === 'examCode') {
        orderByClause = [{ examCode: 'asc' }, { title: 'asc' }];
      } else if (sortBy === 'title') {
        orderByClause = [{ title: 'asc' }];
      } else if (sortBy === 'duration') {
        orderByClause = [{ estimatedDurationMinutes: 'asc' }, { title: 'asc' }];
      }

      const [total, courses] = await Promise.all([
        prisma.course.count({ where: whereClause }),
        prisma.course.findMany({
          where: whereClause,
          skip,
          take: limitNum,
          orderBy: orderByClause,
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
            _count: {
              select: {
                modules: true,
                enrollments: true,
                quizzes: true,
              },
            },
          },
        }),
      ]);

      // Batch-enrich catalogue items with per-user enrollment status and published lesson counts
      const courseIds = courses.map((c) => c.id);
      const enrolledSet = new Set<string>();
      const lessonCountMap = new Map<string, number>();

      if (courseIds.length > 0) {
        if (user && typeof prisma.enrollment?.findMany === 'function') {
          try {
            const userEnrollments = await prisma.enrollment.findMany({
              where: {
                userId: user.id,
                courseId: { in: courseIds },
                status: { not: EnrollmentStatus.DROPPED },
              },
              select: { courseId: true },
            });
            if (Array.isArray(userEnrollments)) {
              for (const row of userEnrollments) {
                if (row?.courseId) enrolledSet.add(row.courseId);
              }
            }
          } catch {
            // Gracefully preserve response in mocked unit tests
          }
        }

        if (typeof prisma.lesson?.findMany === 'function') {
          try {
            const publishedLessons = await prisma.lesson.findMany({
              where: {
                publicationStatus: PublicationStatus.PUBLISHED,
                module: { courseId: { in: courseIds } },
              },
              select: {
                module: { select: { courseId: true } },
              },
            });
            if (Array.isArray(publishedLessons)) {
              for (const l of publishedLessons as Array<any>) {
                const cId = l?.module?.courseId;
                if (cId) {
                  lessonCountMap.set(cId, (lessonCountMap.get(cId) || 0) + 1);
                }
              }
            }
          } catch {
            // Gracefully preserve response in mocked unit tests
          }
        }
      }

      const enrichedCourses = courses.map((c: any) => ({
        ...c,
        lifecycleStatus: computeCourseLifecycleStatus(c),
        isEnrolled: enrolledSet.has(c.id),
        totalLessons: lessonCountMap.get(c.id) ?? c.totalLessons ?? 0,
      }));

      if (canUseCatalogueCache) {
        readCache.set(cacheKey, { items: enrichedCourses, total, page: pageNum, limit: limitNum }, 20000);
      }

      ApiResponse.paginated(res, enrichedCourses, total, pageNum, limitNum);
    } catch (err) {
      next(err);
    }
  },

  async getCourseById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = validateEntityIdParam(req.params.id, 'Course');
      const user = req.user;

      const course = await prisma.course.findUnique({
        where: { id },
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
            orderBy: { ordering: 'asc' },
            include: {
              lessons: {
                orderBy: { ordering: 'asc' },
                include: {
                  resources: {
                    orderBy: { ordering: 'asc' },
                  },
                },
              },
              quizzes: {
                select: {
                  id: true,
                  title: true,
                  publicationStatus: true,
                  timeLimitMinutes: true,
                  passingPercentage: true,
                },
              },
            },
          },
          quizzes: {
            select: {
              id: true,
              title: true,
              instructions: true,
              timeLimitMinutes: true,
              maxAttempts: true,
              passingPercentage: true,
              assessmentType: true,
              publicationStatus: true,
              _count: {
                select: { questions: true },
              },
            },
          },
          assignments: {
            select: {
              id: true,
              moduleId: true,
              title: true,
              instructions: true,
              maxScore: true,
              assignmentCategory: true,
              status: true,
            },
            orderBy: { createdAt: 'asc' },
          },
          competencyMappings: {
            include: {
              competency: {
                select: { id: true, code: true, name: true, description: true },
              },
            },
          },
          _count: {
            select: { enrollments: true },
          },
        },
      });

      if (!course) {
        throw ApiError.notFound(`Course with ID ${id} not found.`);
      }

      const access = await evaluateCourseAccess(course, user, { includeCompletedLessons: true });

      const visibleModules = (course.modules || []).map((m) => ({
        ...m,
        lessons: access.isTrainerAuthorized
          ? m.lessons || []
          : (m.lessons || []).filter((l) => l.publicationStatus === PublicationStatus.PUBLISHED),
        quizzes: access.isTrainerAuthorized
          ? m.quizzes || []
          : (m.quizzes || []).filter((q) => q.publicationStatus === PublicationStatus.PUBLISHED),
      }));

      const visibleQuizzes = access.isTrainerAuthorized
        ? course.quizzes || []
        : (course.quizzes || []).filter((q) => q.publicationStatus === PublicationStatus.PUBLISHED);

      const visibleAssignments = access.isTrainerAuthorized
        ? (course as any).assignments || []
        : ((course as any).assignments || []).filter((a: any) => a.status === 'PUBLISHED');

      // Calculate progress percentage
      const allLessons = visibleModules.flatMap((m) => m.lessons);
      const totalLessonsCount = allLessons.length;
      const completedCount = access.completedLessonIds.length;
      const progressPercentage =
        totalLessonsCount > 0 ? Math.round((completedCount / totalLessonsCount) * 100) : 0;

      // Filter/sanitize lessons: hide contentRef for non-enrolled students
      const sanitizedModules = visibleModules.map((m) => ({
        ...m,
        lessons: m.lessons.map((lesson) => {
          const isCompleted = access.completedLessonIds.includes(lesson.id);
          if (!access.hasContentAccess) {
            return {
              id: lesson.id,
              moduleId: lesson.moduleId,
              title: lesson.title,
              description: lesson.description ?? null,
              learningObjectives: lesson.learningObjectives ?? [],
              activityType: lesson.activityType,
              durationMinutes: lesson.durationMinutes ?? null,
              contentType: lesson.contentType,
              ordering: lesson.ordering,
              publicationStatus: lesson.publicationStatus,
              isLocked: true,
              contentRef: null, // Protected content reference hidden from non-enrolled users
            };
          }
          return {
            ...lesson,
            isLocked: false,
            isCompleted,
          };
        }),
      }));

      // Fetch persistent review status history for authorized trainer/admin inspection
      let reviewHistory: unknown[] = [];
      let readinessSummary: Record<string, unknown> | undefined;
      if (access.isTrainerAuthorized) {
        if (typeof (prisma as any).courseReviewHistory?.findMany === 'function') {
          try {
            reviewHistory = await (prisma as any).courseReviewHistory.findMany({
              where: { courseId: id },
              orderBy: { createdAt: 'desc' },
            });
          } catch {
            reviewHistory = [];
          }
        }
        if (typeof prisma.module?.findMany === 'function') {
          try {
            readinessSummary = await computeCourseReadinessSummary(course);
          } catch {
            readinessSummary = undefined;
          }
        }
      }

      const programmeApprovalRequired = Boolean(
        user?.role === Role.STUDENT && course.programmeId && !access.hasApprovedProgramme
      );

      ApiResponse.success(res, {
        course: {
          ...course,
          lifecycleStatus: computeCourseLifecycleStatus(course),
          ...(access.isTrainerAuthorized ? { reviewHistory, ...(readinessSummary ? { readinessSummary } : {}) } : {}),
          quizzes: programmeApprovalRequired ? [] : visibleQuizzes,
          assignments: programmeApprovalRequired ? [] : visibleAssignments,
          modules: programmeApprovalRequired ? [] : sanitizedModules,
          isEnrolled: access.isEnrolled,
          totalLessons: totalLessonsCount,
          isReadOnlyArchive: access.isReadOnlyArchive,
          programmeApprovalRequired,
          programmeEnrollmentStatus: access.programmeEnrollmentStatus,
          permissions: {
            canManage: access.isTrainerAuthorized,
            canPublish: user?.role === Role.ADMIN,
          },
          enrollment: {
            isEnrolled: access.isEnrolled,
            status: access.enrollmentStatus,
            hasContentAccess: access.hasContentAccess,
            isReadOnlyArchive: access.isReadOnlyArchive,
            programmeApprovalRequired,
            programmeEnrollmentStatus: access.programmeEnrollmentStatus,
            progressPercentage,
            completedLessonsCount: completedCount,
            totalLessonsCount,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async createCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const {
        code,
        examCode,
        certificationTitle,
        certificationType,
        certificationLevel,
        isMicrosoftAligned,
        skillsCovered,
        title,
        description,
        category,
        learningObjectives,
        prerequisites,
        difficultyLevel,
        estimatedDurationMinutes,
        visibility,
        enrollmentMode,
        maxEnrollments,
        enrollmentDeadline,
        programmeId,
        publicationStatus,
        isDemo,
        certificateEnabled,
        certificateRequireCompletion,
        certificateRequirePassingQuizzes,
        certificateMinQuizScore,
        certificateRequireCompetency,
      } = req.body;
      let instructorId = user.id;

      // If Admin, they may assign an explicit instructorId
      if (user.role === Role.ADMIN && req.body.instructorId) {
        instructorId = req.body.instructorId;
      }

      // Verify instructor exists and has appropriate role
      const instructor = await prisma.user.findUnique({
        where: { id: instructorId },
      });

      if (!instructor) {
        throw ApiError.badRequest('Assigned instructor does not exist.');
      }

      if (instructor.role !== Role.INSTRUCTOR && instructor.role !== Role.ADMIN) {
        throw ApiError.badRequest('Assigned user must have an INSTRUCTOR or ADMIN role.');
      }

      // If programmeId is provided, verify programme exists
      if (programmeId) {
        const programme = await prisma.programme.findUnique({
          where: { id: programmeId },
        });
        if (!programme) {
          throw ApiError.badRequest(`Programme with ID ${programmeId} does not exist.`);
        }
      }

      // Trainers cannot self-publish or create already-published courses bypassing Admin approval
      const effectivePublicationStatus =
        user.role === Role.ADMIN ? publicationStatus || PublicationStatus.DRAFT : PublicationStatus.DRAFT;
      const effectiveApprovalStatus =
        user.role === Role.ADMIN && effectivePublicationStatus === PublicationStatus.PUBLISHED
          ? CourseApprovalStatus.APPROVED
          : CourseApprovalStatus.NONE;

      const course = await prisma.course.create({
        data: {
          title,
          description,
          programmeId: programmeId || null,
          instructorId,
          publicationStatus: effectivePublicationStatus,
          approvalStatus: effectiveApprovalStatus,
          ...(effectiveApprovalStatus === CourseApprovalStatus.APPROVED && {
            reviewedById: user.id,
            reviewedAt: new Date(),
            lastPublishedAt: new Date(),
          }),
          ...(code !== undefined && { code }),
          ...(examCode !== undefined && { examCode }),
          ...(certificationTitle !== undefined && { certificationTitle }),
          ...(certificationType !== undefined && { certificationType }),
          ...(certificationLevel !== undefined && { certificationLevel }),
          ...(isMicrosoftAligned !== undefined && { isMicrosoftAligned }),
          ...(skillsCovered !== undefined && { skillsCovered }),
          ...(category !== undefined && { category }),
          ...(learningObjectives !== undefined && { learningObjectives }),
          ...(prerequisites !== undefined && { prerequisites }),
          ...(difficultyLevel !== undefined && { difficultyLevel }),
          ...(estimatedDurationMinutes !== undefined && { estimatedDurationMinutes }),
          ...(visibility !== undefined && { visibility }),
          ...(enrollmentMode !== undefined && { enrollmentMode }),
          ...(maxEnrollments !== undefined && { maxEnrollments }),
          ...(enrollmentDeadline !== undefined && {
            enrollmentDeadline: parseOptionalDate(enrollmentDeadline),
          }),
          ...(isDemo !== undefined && { isDemo }),
          ...(certificateEnabled !== undefined && { certificateEnabled }),
          ...(certificateRequireCompletion !== undefined && { certificateRequireCompletion }),
          ...(certificateRequirePassingQuizzes !== undefined && { certificateRequirePassingQuizzes }),
          ...(certificateMinQuizScore !== undefined && { certificateMinQuizScore }),
          ...(certificateRequireCompetency !== undefined && { certificateRequireCompetency }),
        },
        include: {
          instructor: {
            select: { id: true, name: true, email: true },
          },
          programme: {
            select: { id: true, title: true },
          },
        },
      });

      logger.info('Course created successfully', {
        courseId: course.id,
        instructorId: course.instructorId,
        createdBy: user.id,
      });

      readCache.invalidatePrefix('courses:');
      ApiResponse.success(
        res,
        { course: { ...course, lifecycleStatus: computeCourseLifecycleStatus(course) } },
        'Course created successfully',
        201
      );
    } catch (err) {
      next(err);
    }
  },

  async updateCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;
      const {
        code,
        examCode,
        certificationTitle,
        certificationType,
        certificationLevel,
        isMicrosoftAligned,
        skillsCovered,
        title,
        description,
        category,
        learningObjectives,
        prerequisites,
        difficultyLevel,
        estimatedDurationMinutes,
        visibility,
        enrollmentMode,
        maxEnrollments,
        enrollmentDeadline,
        programmeId,
        instructorId,
        publicationStatus,
        certificateEnabled,
        certificateRequireCompletion,
        certificateRequirePassingQuizzes,
        certificateMinQuizScore,
        certificateRequireCompetency,
      } = req.body;

      const course = await prisma.course.findUnique({ where: { id } });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${id} not found.`);
      }

      // Check ownership: instructors can only modify courses they authored
      if (user.role === Role.INSTRUCTOR && course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to modify this course.');
      }

      // Only admins can reassign instructorId
      if (instructorId && instructorId !== course.instructorId) {
        if (user.role !== Role.ADMIN) {
          throw ApiError.forbidden('Only administrators can reassign course instructors.');
        }

        const newInstructor = await prisma.user.findUnique({ where: { id: instructorId } });
        if (!newInstructor || (newInstructor.role !== Role.INSTRUCTOR && newInstructor.role !== Role.ADMIN)) {
          throw ApiError.badRequest('New instructor must exist and possess INSTRUCTOR or ADMIN role.');
        }
      }

      // Verify programmeId if updated
      if (programmeId !== undefined && programmeId !== null) {
        const programme = await prisma.programme.findUnique({ where: { id: programmeId } });
        if (!programme) {
          throw ApiError.badRequest(`Programme with ID ${programmeId} does not exist.`);
        }
      }

      // Prevent direct API status manipulation: disallow modifying review/approval fields via generic PATCH
      if (
        req.body.approvalStatus !== undefined ||
        req.body.reviewedById !== undefined ||
        req.body.reviewedAt !== undefined ||
        req.body.reviewFeedback !== undefined
      ) {
        throw ApiError.forbidden(
          'Course review and approval status can only be changed through the review workflow.',
          'COURSE_APPROVAL_REQUIRED'
        );
      }

      // Validate publication requirements if transitioning to PUBLISHED
      if (
        publicationStatus === PublicationStatus.PUBLISHED &&
        course.publicationStatus !== PublicationStatus.PUBLISHED
      ) {
        if (user.role !== Role.ADMIN) {
          throw ApiError.forbidden(
            'Trainers cannot publish courses directly without Administrator approval.',
            'COURSE_APPROVAL_REQUIRED'
          );
        }

        if (course.approvalStatus !== CourseApprovalStatus.APPROVED) {
          throw ApiError.badRequest(
            'Course must be approved via administrator review before it can be published.',
            'COURSE_MUST_BE_APPROVED_FIRST'
          );
        }

        const modulesCount = await prisma.module.count({
          where: { courseId: id },
        });

        if (modulesCount === 0) {
          throw ApiError.badRequest(
            'Cannot publish course without curriculum content. Please add at least one module before publishing.',
            'COURSE_EMPTY_MODULES'
          );
        }

        const lessonsCount = await prisma.lesson.count({
          where: { module: { courseId: id } },
        });

        if (lessonsCount === 0) {
          throw ApiError.badRequest(
            'Cannot publish course without learning materials. Please add at least one lesson before publishing.',
            'COURSE_EMPTY_LESSONS'
          );
        }
      }

      const effectivePublicationUpdate =
        user.role === Role.ADMIN
          ? publicationStatus
          : publicationStatus === PublicationStatus.PUBLISHED
          ? undefined
          : publicationStatus;

      const updated = await prisma.course.update({
        where: { id },
        data: {
          ...(code !== undefined && { code }),
          ...(examCode !== undefined && { examCode }),
          ...(certificationTitle !== undefined && { certificationTitle }),
          ...(certificationType !== undefined && { certificationType }),
          ...(certificationLevel !== undefined && { certificationLevel }),
          ...(isMicrosoftAligned !== undefined && { isMicrosoftAligned }),
          ...(skillsCovered !== undefined && { skillsCovered }),
          ...(title !== undefined && { title }),
          ...(description !== undefined && { description }),
          ...(category !== undefined && { category }),
          ...(learningObjectives !== undefined && { learningObjectives }),
          ...(prerequisites !== undefined && { prerequisites }),
          ...(difficultyLevel !== undefined && { difficultyLevel }),
          ...(estimatedDurationMinutes !== undefined && { estimatedDurationMinutes }),
          ...(visibility !== undefined && { visibility }),
          ...(enrollmentMode !== undefined && { enrollmentMode }),
          ...(maxEnrollments !== undefined && { maxEnrollments }),
          ...(enrollmentDeadline !== undefined && {
            enrollmentDeadline: parseOptionalDate(enrollmentDeadline),
          }),
          ...(programmeId !== undefined && { programmeId }),
          ...(instructorId !== undefined && user.role === Role.ADMIN && { instructorId }),
          ...(effectivePublicationUpdate !== undefined && { publicationStatus: effectivePublicationUpdate }),
          ...(user.role === Role.ADMIN &&
            effectivePublicationUpdate === PublicationStatus.PUBLISHED && {
              lastPublishedAt: new Date(),
              archivedAt: null,
            }),
          ...(certificateEnabled !== undefined && { certificateEnabled }),
          ...(certificateRequireCompletion !== undefined && { certificateRequireCompletion }),
          ...(certificateRequirePassingQuizzes !== undefined && { certificateRequirePassingQuizzes }),
          ...(certificateMinQuizScore !== undefined && { certificateMinQuizScore }),
          ...(certificateRequireCompetency !== undefined && { certificateRequireCompetency }),
        },
        include: {
          instructor: {
            select: { id: true, name: true, email: true },
          },
          programme: {
            select: { id: true, title: true },
          },
        },
      });

      if (
        user.role === Role.ADMIN &&
        effectivePublicationUpdate === PublicationStatus.DRAFT &&
        course.publicationStatus === PublicationStatus.PUBLISHED
      ) {
        await recordCourseReviewEvent({
          courseId: id,
          actorId: user.id,
          actorName: (user as any).name ?? 'Administrator',
          actorRole: user.role,
          action: 'UNPUBLISHED',
          fromApprovalStatus: course.approvalStatus,
          toApprovalStatus: updated.approvalStatus,
          fromPublicationStatus: course.publicationStatus,
          toPublicationStatus: updated.publicationStatus,
          comments: 'Course unpublished to draft status by administrator.',
        });
      }

      if (
        user.role === Role.ADMIN &&
        effectivePublicationUpdate === PublicationStatus.PUBLISHED &&
        course.publicationStatus !== PublicationStatus.PUBLISHED &&
        updated.instructorId
      ) {
        const programmeTitle = updated.programme?.title || 'Unassigned Programme';
        const certAlignment = formatCertificationAlignment(updated);
        const trainerEditUrl = `/instructor/courses/${updated.id}/edit`;
        await notificationService.createNotification({
          recipientId: updated.instructorId,
          senderId: user.id,
          courseId: updated.id,
          actionUrl: trainerEditUrl,
          type: NotificationType.COURSE,
          title: `Course Published: ${updated.title}`,
          content: `Course "${updated.title}" (Programme: ${programmeTitle} | Certification: ${certAlignment}) is now PUBLISHED and open for student enrollments.`,
          deduplicationKey: `course-publish:${updated.id}:${updated.lastPublishedAt ? updated.lastPublishedAt.toISOString() : 'now'}`,
          metadata: {
            event: 'COURSE_PUBLISHED',
            courseId: updated.id,
            courseTitle: updated.title,
            programmeTitle,
            certificationAlignment: certAlignment,
            courseStatus: 'PUBLISHED',
            reviewerName: (user as any).name ?? 'Administrator',
            publishedAt: updated.lastPublishedAt?.toISOString() || new Date().toISOString(),
            actionUrl: trainerEditUrl,
          },
        });
      }

      logger.info('Course updated', { courseId: id, updatedBy: user.id });

      readCache.invalidatePrefix('courses:');
      ApiResponse.success(
        res,
        { course: { ...updated, lifecycleStatus: computeCourseLifecycleStatus(updated) } },
        'Course updated successfully'
      );
    } catch (err) {
      next(err);
    }
  },

  async deleteCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;

      const course = await prisma.course.findUnique({ where: { id } });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${id} not found.`);
      }

      // Check ownership
      if (user.role === Role.INSTRUCTOR && course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to delete this course.');
      }

      // Check whether enrolled learners exist before destructive deletion
      const activeEnrollmentsCount = await prisma.enrollment.count({
        where: { courseId: id },
      });

      if (activeEnrollmentsCount > 0) {
        throw ApiError.badRequest(
          'Cannot permanently delete a course that has enrolled learners. Please archive the course instead to preserve student enrollment history and completion records.',
          'COURSE_HAS_ENROLLMENTS'
        );
      }

      await prisma.course.delete({ where: { id } });

      logger.info('Course deleted', { courseId: id, deletedBy: user.id });

      readCache.invalidatePrefix('courses:');
      ApiResponse.success(res, { id }, 'Course deleted successfully');
    } catch (err) {
      next(err);
    }
  },

  async publishCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;

      if (user.role !== Role.ADMIN) {
        throw ApiError.forbidden(
          'Trainers cannot publish courses without Administrator approval.',
          'COURSE_APPROVAL_REQUIRED'
        );
      }

      const course = await prisma.course.findUnique({ where: { id } });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${id} not found.`);
      }

      if (course.approvalStatus !== CourseApprovalStatus.APPROVED) {
        throw ApiError.badRequest(
          'This course must be reviewed and approved before it can be published.',
          'COURSE_MUST_BE_APPROVED_FIRST'
        );
      }

      // Prevent invalid publication: course must have at least one module
      const modulesCount = await prisma.module.count({
        where: { courseId: id },
      });

      if (modulesCount === 0) {
        throw ApiError.badRequest(
          'Cannot publish course without curriculum content. Please add at least one module before publishing.',
          'COURSE_EMPTY_MODULES'
        );
      }

      // Prevent invalid publication: course must have at least one lesson
      const lessonsCount = await prisma.lesson.count({
        where: { module: { courseId: id } },
      });

      if (lessonsCount === 0) {
        throw ApiError.badRequest(
          'Cannot publish course without learning materials. Please add at least one lesson before publishing.',
          'COURSE_EMPTY_LESSONS'
        );
      }

      const updated = await prisma.course.update({
        where: { id },
        data: {
          publicationStatus: PublicationStatus.PUBLISHED,
          lastPublishedAt: new Date(),
          archivedAt: null,
        },
        include: {
          instructor: { select: { id: true, name: true, email: true } },
          programme: { select: { id: true, title: true } },
        },
      });

      await recordCourseReviewEvent({
        courseId: id,
        actorId: user.id,
        actorName: (user as any).name ?? 'Administrator',
        actorRole: user.role,
        action: 'PUBLISHED',
        fromApprovalStatus: course.approvalStatus,
        toApprovalStatus: updated.approvalStatus,
        fromPublicationStatus: course.publicationStatus,
        toPublicationStatus: updated.publicationStatus,
        comments: 'Course published to student catalogue by administrator.',
      });

      await createCourseVersionSnapshot(id, user.id, 'Published version snapshot').catch(() => {});

      logger.info('Course published', { courseId: id, publishedBy: user.id });

      if (updated.instructorId) {
        const certAlignment = formatCertificationAlignment(updated);
        const programmeTitle = updated.programme?.title || 'Unassigned Programme';
        const trainerEditUrl = `/instructor/courses/${updated.id}/edit`;
        await notificationService.createNotification({
          recipientId: updated.instructorId,
          senderId: user.id,
          courseId: updated.id,
          actionUrl: trainerEditUrl,
          type: NotificationType.COURSE,
          title: `Course Published: ${updated.title}`,
          content: `Course "${updated.title}" (Programme: ${programmeTitle} | Certification: ${certAlignment}) is now PUBLISHED and open for student enrollments.`,
          deduplicationKey: `course-publish:${updated.id}:${updated.lastPublishedAt ? updated.lastPublishedAt.toISOString() : 'now'}`,
          metadata: {
            event: 'COURSE_PUBLISHED',
            courseId: updated.id,
            courseTitle: updated.title,
            programmeTitle,
            certificationAlignment: certAlignment,
            examCode: updated.examCode ?? null,
            certificationTitle: updated.certificationTitle ?? null,
            courseStatus: 'PUBLISHED',
            reviewerName: (user as any).name ?? 'Administrator',
            publishedAt: updated.lastPublishedAt?.toISOString() || new Date().toISOString(),
            actionUrl: trainerEditUrl,
          },
        });
      }

      readCache.invalidatePrefix('courses:');
      ApiResponse.success(
        res,
        { course: { ...updated, lifecycleStatus: computeCourseLifecycleStatus(updated) } },
        'Course published successfully'
      );
    } catch (err) {
      next(err);
    }
  },

  async unpublishCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;

      if (user.role !== Role.ADMIN) {
        throw ApiError.forbidden('Only administrators can unpublish courses.');
      }

      const course = await prisma.course.findUnique({ where: { id } });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${id} not found.`);
      }

      const updated = await prisma.course.update({
        where: { id },
        data: { publicationStatus: PublicationStatus.DRAFT },
        include: {
          instructor: { select: { id: true, name: true, email: true } },
          programme: { select: { id: true, title: true } },
        },
      });

      await recordCourseReviewEvent({
        courseId: id,
        actorId: user.id,
        actorName: (user as any).name ?? 'Administrator',
        actorRole: user.role,
        action: 'UNPUBLISHED',
        fromApprovalStatus: course.approvalStatus,
        toApprovalStatus: updated.approvalStatus,
        fromPublicationStatus: course.publicationStatus,
        toPublicationStatus: updated.publicationStatus,
        comments: 'Course unpublished from student catalogue.',
      });

      logger.info('Course unpublished to draft', { courseId: id, updatedBy: user.id });
      readCache.invalidatePrefix('courses:');
      ApiResponse.success(
        res,
        { course: { ...updated, lifecycleStatus: computeCourseLifecycleStatus(updated) } },
        'Course unpublished successfully'
      );
    } catch (err) {
      next(err);
    }
  },

  async archiveCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;

      if (user.role !== Role.ADMIN) {
        throw ApiError.forbidden('Only administrators can archive courses.');
      }

      const course = await prisma.course.findUnique({ where: { id } });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${id} not found.`);
      }

      const updated = await prisma.course.update({
        where: { id },
        data: {
          publicationStatus: PublicationStatus.ARCHIVED,
          archivedAt: new Date(),
        },
        include: {
          instructor: { select: { id: true, name: true, email: true } },
          programme: { select: { id: true, title: true } },
        },
      });

      await recordCourseReviewEvent({
        courseId: id,
        actorId: user.id,
        actorName: (user as any).name ?? 'Administrator',
        actorRole: user.role,
        action: 'ARCHIVED',
        fromApprovalStatus: course.approvalStatus,
        toApprovalStatus: updated.approvalStatus,
        fromPublicationStatus: course.publicationStatus,
        toPublicationStatus: updated.publicationStatus,
        comments: 'Course archived safely with historical learning records preserved.',
      });

      logger.info('Course archived', { courseId: id, archivedBy: user.id });
      readCache.invalidatePrefix('courses:');
      ApiResponse.success(
        res,
        { course: { ...updated, lifecycleStatus: computeCourseLifecycleStatus(updated) } },
        'Course archived successfully'
      );
    } catch (err) {
      next(err);
    }
  },

  async submitForApproval(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;
      const submissionComments = (req.body?.comments as string | undefined)?.trim();

      const course = await prisma.course.findUnique({ where: { id } });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${id} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to submit this course for approval.');
      }

      if (course.publicationStatus === PublicationStatus.ARCHIVED) {
        throw ApiError.badRequest(
          'Archived courses cannot be submitted for approval.',
          'INVALID_COURSE_STATE'
        );
      }

      if (course.approvalStatus === CourseApprovalStatus.PENDING_REVIEW) {
        throw ApiError.badRequest(
          'This course is already pending administrator review.',
          'ALREADY_PENDING_REVIEW'
        );
      }

      const readiness = await computeCourseReadinessSummary(course);
      if (readiness.modulesCount === 0) {
        throw ApiError.badRequest(
          'Add at least one curriculum module before submitting this course for approval.',
          'COURSE_EMPTY_MODULES'
        );
      }

      if (readiness.lessonsCount === 0) {
        throw ApiError.badRequest(
          'Add at least one lesson with learning materials before submitting this course for approval.',
          'COURSE_EMPTY_LESSONS'
        );
      }

      if (readiness.emptyModulesCount > 0) {
        throw ApiError.badRequest(
          readiness.errors[0] || 'Every module must include at least one lesson before submission.',
          'COURSE_MODULE_MISSING_LESSONS'
        );
      }

      const isResubmission =
        course.approvalStatus === CourseApprovalStatus.CHANGES_REQUESTED ||
        course.approvalStatus === CourseApprovalStatus.REJECTED;
      const submittedAt = new Date();

      // Atomic conditional transition so concurrent retries/double-clicks cannot trigger duplicate notifications
      if (typeof prisma.course.updateMany === 'function') {
        const transition = await prisma.course.updateMany({
          where: {
            id,
            approvalStatus: { not: CourseApprovalStatus.PENDING_REVIEW },
            publicationStatus: { not: PublicationStatus.ARCHIVED },
          },
          data: {
            approvalStatus: CourseApprovalStatus.PENDING_REVIEW,
            submittedForApprovalAt: submittedAt,
          },
        });
        if (transition.count === 0) {
          throw ApiError.badRequest(
            'This course is already pending administrator review.',
            'ALREADY_PENDING_REVIEW'
          );
        }
      }

      const updated =
        typeof prisma.course.updateMany === 'function'
          ? await prisma.course.findUniqueOrThrow({
              where: { id },
              include: {
                instructor: { select: { id: true, name: true, email: true } },
                programme: { select: { id: true, title: true } },
              },
            })
          : await prisma.course.update({
              where: { id },
              data: {
                approvalStatus: CourseApprovalStatus.PENDING_REVIEW,
                submittedForApprovalAt: submittedAt,
              },
              include: {
                instructor: { select: { id: true, name: true, email: true } },
                programme: { select: { id: true, title: true } },
              },
            });

      await recordCourseReviewEvent({
        courseId: id,
        actorId: user.id,
        actorName: (user as any).name ?? updated.instructor?.name ?? 'Instructor',
        actorRole: user.role,
        action: isResubmission ? 'RESUBMITTED' : 'SUBMITTED',
        fromApprovalStatus: course.approvalStatus,
        toApprovalStatus: updated.approvalStatus,
        fromPublicationStatus: course.publicationStatus,
        toPublicationStatus: updated.publicationStatus,
        comments:
          submissionComments ||
          (isResubmission
            ? 'Revised course resubmitted for administrator review.'
            : 'Draft course submitted for administrator approval.'),
      });

      try {
        await prisma.auditLog.create({
          data: {
            actorId: user.id,
            action: isResubmission ? 'COURSE_RESUBMITTED_FOR_APPROVAL' : 'COURSE_SUBMITTED_FOR_APPROVAL',
            entityType: 'Course',
            entityId: id,
            metadata: JSON.stringify({
              title: updated.title,
              modulesCount: readiness.modulesCount,
              lessonsCount: readiness.lessonsCount,
              assessmentsCount: readiness.assessmentsCount,
            }),
          },
        });
      } catch {
        // Non-blocking audit
      }

      if (typeof prisma.user.findMany === 'function') {
        try {
          const admins = await prisma.user.findMany({
            where: { role: Role.ADMIN, accountStatus: AccountStatus.ACTIVE },
            select: { id: true },
          });
          const trainerName = updated.instructor?.name || (user as any).name || 'Assigned Trainer';
          const programmeTitle = updated.programme?.title || 'Unassigned Programme';
          const certAlignment = formatCertificationAlignment(updated);
          const submittedIso = (updated.submittedForApprovalAt || submittedAt).toISOString();
          const reviewUrl = `/admin/courses/${updated.id}`;
          const oversightQueueUrl = `/admin/courses?reviewCourseId=${updated.id}`;
          const lifecycleStatus = computeCourseLifecycleStatus(updated);
          const dedupCycle = `course-submit:${updated.id}:${course.reviewedAt ? course.reviewedAt.toISOString() : 'initial'}:${isResubmission ? 'resubmit' : 'submit'}`;

          for (const admin of admins) {
            await notificationService.createNotification({
              recipientId: admin.id,
              senderId: user.id,
              courseId: updated.id,
              actionUrl: reviewUrl,
              type: NotificationType.COURSE,
              bypassPreferences: true,
              deduplicationKey: dedupCycle,
              title: `Course ${isResubmission ? 'Resubmission' : 'Submitted'} for Approval: ${updated.title}`,
              content: `Trainer: ${trainerName} | Course: "${updated.title}" | Programme: ${programmeTitle} | Certification: ${certAlignment} | Status: ${lifecycleStatus} | Submitted: ${submittedIso}. Review link: ${reviewUrl}`,
              metadata: {
                event: 'COURSE_SUBMITTED_FOR_APPROVAL',
                isResubmission,
                courseId: updated.id,
                courseTitle: updated.title,
                trainerId: updated.instructor?.id ?? user.id,
                trainerName,
                programmeId: updated.programme?.id ?? updated.programmeId ?? null,
                programmeTitle,
                certificationAlignment: certAlignment,
                examCode: updated.examCode ?? null,
                certificationTitle: updated.certificationTitle ?? null,
                submittedAt: submittedIso,
                courseStatus: lifecycleStatus,
                approvalStatus: updated.approvalStatus,
                reviewUrl,
                oversightQueueUrl,
              },
            });
          }
        } catch {
          // Non-blocking notifications
        }
      }

      readCache.invalidatePrefix('courses:');
      ApiResponse.success(
        res,
        {
          course: { ...updated, lifecycleStatus: computeCourseLifecycleStatus(updated) },
          readiness,
        },
        'Course submitted for administrator review.'
      );
    } catch (err) {
      next(err);
    }
  },

  async reviewCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const admin = req.user!;
      const rawBody = req.body as {
        decision: CourseApprovalStatus | 'REVISION_REQUIRED';
        feedback?: string;
        comments?: string;
        publishImmediately?: boolean;
      };

      const normalizedDecision: CourseApprovalStatus =
        rawBody.decision === 'REVISION_REQUIRED'
          ? CourseApprovalStatus.CHANGES_REQUESTED
          : rawBody.decision;
      const reviewComment = (rawBody.feedback ?? rawBody.comments ?? '').trim();
      const publishImmediately = Boolean(rawBody.publishImmediately);

      if (admin.role !== Role.ADMIN) {
        throw ApiError.forbidden('Only administrators may review and approve courses.');
      }

      const course = await prisma.course.findUnique({ where: { id } });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${id} not found.`);
      }

      if (course.publicationStatus === PublicationStatus.ARCHIVED) {
        throw ApiError.badRequest('Archived courses cannot be reviewed without unarchiving.', 'INVALID_COURSE_STATE');
      }

      if (
        (normalizedDecision === CourseApprovalStatus.REJECTED ||
          normalizedDecision === CourseApprovalStatus.CHANGES_REQUESTED) &&
        reviewComment.length < 3
      ) {
        throw ApiError.badRequest(
          'Review comments are required when rejecting a course or requesting revisions.',
          'REVIEW_COMMENTS_REQUIRED'
        );
      }

      const willPublish = normalizedDecision === CourseApprovalStatus.APPROVED && publishImmediately;
      if (willPublish) {
        const [modulesCount, lessonsCount] = await Promise.all([
          prisma.module.count({ where: { courseId: id } }),
          prisma.lesson.count({ where: { module: { courseId: id } } }),
        ]);
        if (modulesCount === 0) {
          throw ApiError.badRequest(
            'Cannot publish course without at least one module.',
            'COURSE_EMPTY_MODULES'
          );
        }
        if (lessonsCount === 0) {
          throw ApiError.badRequest(
            'Cannot publish course without at least one lesson.',
            'COURSE_EMPTY_LESSONS'
          );
        }
      }

      const targetPublicationStatus =
        normalizedDecision === CourseApprovalStatus.APPROVED
          ? willPublish
            ? PublicationStatus.PUBLISHED
            : course.publicationStatus
          : PublicationStatus.DRAFT;

      const updated = await prisma.course.update({
        where: { id },
        data: {
          approvalStatus: normalizedDecision,
          reviewedAt: new Date(),
          reviewedById: admin.id,
          reviewFeedback: reviewComment || null,
          publicationStatus: targetPublicationStatus,
          ...(willPublish && { lastPublishedAt: new Date(), archivedAt: null }),
        },
        include: {
          instructor: { select: { id: true, name: true, email: true } },
          programme: { select: { id: true, title: true } },
        },
      });

      const historyAction =
        normalizedDecision === CourseApprovalStatus.APPROVED
          ? 'APPROVED'
          : normalizedDecision === CourseApprovalStatus.REJECTED
          ? 'REJECTED'
          : 'REVISION_REQUIRED';

      await recordCourseReviewEvent({
        courseId: id,
        actorId: admin.id,
        actorName: (admin as any).name ?? 'Administrator',
        actorRole: admin.role,
        action: historyAction,
        fromApprovalStatus: course.approvalStatus,
        toApprovalStatus: normalizedDecision,
        fromPublicationStatus: course.publicationStatus,
        toPublicationStatus: willPublish ? course.publicationStatus : targetPublicationStatus,
        comments: reviewComment || null,
      });

      if (willPublish) {
        await recordCourseReviewEvent({
          courseId: id,
          actorId: admin.id,
          actorName: (admin as any).name ?? 'Administrator',
          actorRole: admin.role,
          action: 'PUBLISHED',
          fromApprovalStatus: normalizedDecision,
          toApprovalStatus: normalizedDecision,
          fromPublicationStatus: PublicationStatus.DRAFT,
          toPublicationStatus: PublicationStatus.PUBLISHED,
          comments: 'Published immediately upon administrator approval.',
        });
        await createCourseVersionSnapshot(id, admin.id, reviewComment || 'Approved and published by administrator').catch(() => {});
      }

      try {
        await prisma.auditLog.create({
          data: {
            actorId: admin.id,
            action: `COURSE_REVIEW_${normalizedDecision}`,
            entityType: 'Course',
            entityId: id,
            metadata: JSON.stringify({
              decision: normalizedDecision,
              lifecycleAction: historyAction,
              publishImmediately: willPublish,
              feedback: reviewComment || null,
            }),
          },
        });
      } catch {
        // Non-blocking audit
      }

      if (updated.instructorId) {
        const trainerEditUrl = `/instructor/courses/${updated.id}/edit`;
        const programmeTitle = updated.programme?.title || 'Unassigned Programme';
        const certAlignment = formatCertificationAlignment(updated);
        const reviewerName = (admin as any).name ?? 'Administrator';
        const reviewedAtIso = updated.reviewedAt?.toISOString() || new Date().toISOString();
        const decisionDedup = `course-review:${updated.id}:${historyAction}:${reviewedAtIso}`;

        await notificationService.createNotification({
          recipientId: updated.instructorId,
          senderId: admin.id,
          courseId: updated.id,
          actionUrl: trainerEditUrl,
          type: NotificationType.COURSE,
          deduplicationKey: decisionDedup,
          title: `Course Review (${historyAction.replace('_', ' ')}): ${updated.title}`,
          content:
            normalizedDecision === CourseApprovalStatus.APPROVED
              ? `Your course "${updated.title}" (Programme: ${programmeTitle} | Certification: ${certAlignment}) was APPROVED${willPublish ? ' and published' : ' and is ready for publication'}.${reviewComment ? ` Admin feedback: ${reviewComment}` : ''}`
              : `Your course "${updated.title}" (Programme: ${programmeTitle} | Certification: ${certAlignment}) status updated to ${historyAction.replace('_', ' ')}.${reviewComment ? ` Admin feedback: ${reviewComment}` : ''}`,
          metadata: {
            event: 'COURSE_REVIEW_DECISION',
            decision: historyAction,
            courseId: updated.id,
            courseTitle: updated.title,
            programmeTitle,
            certificationAlignment: certAlignment,
            examCode: updated.examCode ?? null,
            certificationTitle: updated.certificationTitle ?? null,
            courseStatus: computeCourseLifecycleStatus(updated),
            approvalStatus: updated.approvalStatus,
            reviewerName,
            feedback: reviewComment || null,
            reviewedAt: reviewedAtIso,
            actionUrl: trainerEditUrl,
          },
        });

        if (willPublish) {
          await notificationService.createNotification({
            recipientId: updated.instructorId,
            senderId: admin.id,
            courseId: updated.id,
            actionUrl: trainerEditUrl,
            type: NotificationType.COURSE,
            deduplicationKey: `course-publish:${updated.id}:${reviewedAtIso}`,
            title: `Course Published: ${updated.title}`,
            content: `Course "${updated.title}" (Programme: ${programmeTitle} | Certification: ${certAlignment}) is now PUBLISHED and visible to students.`,
            metadata: {
              event: 'COURSE_PUBLISHED',
              courseId: updated.id,
              courseTitle: updated.title,
              programmeTitle,
              certificationAlignment: certAlignment,
              courseStatus: 'PUBLISHED',
              reviewerName,
              publishedAt: reviewedAtIso,
              actionUrl: trainerEditUrl,
            },
          });
        }
      }

      readCache.invalidatePrefix('courses:');
      ApiResponse.success(
        res,
        { course: { ...updated, lifecycleStatus: computeCourseLifecycleStatus(updated) } },
        `Course marked as ${normalizedDecision}${willPublish ? ' and published' : ''}.`
      );
    } catch (err) {
      next(err);
    }
  },

  async getCourseReviewHistory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = validateEntityIdParam(req.params.id, 'Course');
      const user = req.user!;

      const course = await prisma.course.findUnique({
        where: { id },
        select: {
          id: true,
          title: true,
          instructorId: true,
          programmeId: true,
          description: true,
          examCode: true,
          learningObjectives: true,
          publicationStatus: true,
          approvalStatus: true,
          submittedForApprovalAt: true,
          reviewedAt: true,
          reviewedById: true,
          reviewFeedback: true,
          lastPublishedAt: true,
        },
      });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${id} not found.`);
      }

      if (user.role === Role.INSTRUCTOR) {
        const canAccess =
          course.instructorId === user.id ||
          (course.programmeId ? await isAssignedProgrammeTrainer(user.id, course.programmeId) : false);
        if (!canAccess) {
          throw ApiError.forbidden('You do not have permission to view this course review history.');
        }
      }

      const [reviewHistory, readiness] = await Promise.all([
        typeof (prisma as any).courseReviewHistory?.findMany === 'function'
          ? (prisma as any).courseReviewHistory.findMany({
              where: { courseId: id },
              orderBy: { createdAt: 'desc' },
            })
          : Promise.resolve([]),
        computeCourseReadinessSummary(course),
      ]);

      ApiResponse.success(res, {
        courseId: course.id,
        title: course.title,
        lifecycleStatus: computeCourseLifecycleStatus(course),
        publicationStatus: course.publicationStatus,
        approvalStatus: course.approvalStatus,
        submittedForApprovalAt: course.submittedForApprovalAt,
        reviewedAt: course.reviewedAt,
        reviewedById: course.reviewedById,
        reviewFeedback: course.reviewFeedback,
        reviewHistory,
        readiness,
      });
    } catch (err) {
      next(err);
    }
  },

  async listCourseVersions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;

      const course = await prisma.course.findUnique({ where: { id } });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${id} not found.`);
      }

      if (!(await canManageCourse(course, user))) {
        throw ApiError.forbidden('You do not have permission to view course version history.');
      }

      const versions = await prisma.courseVersion.findMany({
        where: { courseId: id },
        orderBy: { versionNumber: 'desc' },
      });

      ApiResponse.success(res, { courseId: id, currentVersion: course.version, versions });
    } catch (err) {
      next(err);
    }
  },

  async createCourseVersion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;
      const { summaryNote } = req.body as { summaryNote?: string };

      const course = await prisma.course.findUnique({ where: { id } });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${id} not found.`);
      }

      if (!(await canManageCourse(course, user))) {
        throw ApiError.forbidden('You do not have permission to version this course.');
      }

      const versionRecord = await createCourseVersionSnapshot(id, user.id, summaryNote);
      ApiResponse.created(res, { version: versionRecord }, 'Course version snapshot saved.');
    } catch (err) {
      next(err);
    }
  },

  async getInstructorCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const { page = 1, limit = 10, search, status, approvalStatus } = req.query as {
        page?: number;
        limit?: number;
        search?: string;
        status?: PublicationStatus;
        approvalStatus?: CourseApprovalStatus;
      };

      const pageNum = Number(page) || 1;
      const limitNum = Number(limit) || 10;
      const skip = (pageNum - 1) * limitNum;

      const whereClause: Record<string, unknown> = {};
      const andClauses: Record<string, unknown>[] = [];

      // If Instructor, restrict to owned courses or programmes they are explicitly assigned to train
      if (user.role === Role.INSTRUCTOR) {
        const assignedProgIds = await getAssignedProgrammeIdsForTrainer(user.id);
        if (assignedProgIds.length > 0) {
          andClauses.push({
            OR: [{ instructorId: user.id }, { programmeId: { in: assignedProgIds } }],
          });
        } else {
          whereClause.instructorId = user.id;
        }
      } else if (user.role === Role.ADMIN) {
        // Admin can optionally filter by instructorId query param
        const queryInstructorId = req.query.instructorId as string | undefined;
        if (queryInstructorId) {
          whereClause.instructorId = queryInstructorId;
        }
      }

      if (status) {
        whereClause.publicationStatus = status;
      }

      if (approvalStatus) {
        whereClause.approvalStatus = approvalStatus;
      }

      if (search) {
        andClauses.push({
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
          ],
        });
      }

      if (andClauses.length > 0) {
        whereClause.AND = andClauses;
      }

      const [total, courses] = await Promise.all([
        prisma.course.count({ where: whereClause }),
        prisma.course.findMany({
          where: whereClause,
          skip,
          take: limitNum,
          orderBy: { updatedAt: 'desc' },
          include: {
            instructor: { select: { id: true, name: true, email: true } },
            programme: { select: { id: true, title: true, programmeType: true } },
            quizzes: {
              select: {
                id: true,
                title: true,
                publicationStatus: true,
                timeLimitMinutes: true,
                maxAttempts: true,
                _count: {
                  select: {
                    questions: true,
                    attempts: true,
                  },
                },
              },
            },
            _count: {
              select: {
                modules: true,
                enrollments: true,
                quizzes: true,
              },
            },
          },
        }),
      ]);

      const enrichedInstructorCourses = courses.map((c: any) => ({
        ...c,
        lifecycleStatus: computeCourseLifecycleStatus(c),
      }));

      ApiResponse.paginated(res, enrichedInstructorCourses, total, pageNum, limitNum);
    } catch (err) {
      next(err);
    }
  },

  async getCourseEnrollments(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = (req.params.id || req.params.courseId) as string;
      const user = req.user!;

      const course = await prisma.course.findUnique({
        where: { id },
        include: {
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

      if (!course) {
        throw ApiError.notFound(`Course with ID ${id} not found.`);
      }

      // Cross-instructor security check: Only course owner, assigned programme trainer, or admin can view course enrollments
      const isAssignedEnrollViewer =
        user.role === Role.INSTRUCTOR &&
        course.instructorId !== user.id &&
        (await isAssignedProgrammeTrainer(user.id, course.programmeId));
      if (user.role === Role.INSTRUCTOR && course.instructorId !== user.id && !isAssignedEnrollViewer) {
        throw ApiError.forbidden('You do not have permission to view enrollments for this course.');
      }

      const totalPublishedLessons = course.modules.reduce((acc, m) => acc + m.lessons.length, 0);

      const enrollments = await prisma.enrollment.findMany({
        where: { courseId: id },
        include: {
          user: {
            select: { id: true, name: true, email: true, accountStatus: true },
          },
        },
        orderBy: { enrolledAt: 'desc' },
      });

      const studentIds = enrollments.map((e) => e.userId);
      const completedCountByStudent = new Map<string, number>();

      try {
        const completedProgress = await prisma.lessonProgress.findMany({
          where: {
            userId: { in: studentIds },
            isCompleted: true,
            lesson: {
              module: { courseId: id },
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

      const roster = await Promise.all(
        enrollments.map(async (e) => {
          let completedCount = completedCountByStudent.get(e.userId);
          if (completedCount === undefined) {
            try {
              completedCount = await prisma.lessonProgress.count({
                where: {
                  userId: e.userId,
                  isCompleted: true,
                  lesson: {
                    module: { courseId: id },
                    publicationStatus: PublicationStatus.PUBLISHED,
                  },
                },
              });
            } catch {
              completedCount = 0;
            }
          }

          const progressPercentage =
            totalPublishedLessons > 0
              ? Math.round((completedCount / totalPublishedLessons) * 100)
              : 0;

          return {
            enrollmentId: e.id,
            student: e.user,
            status: e.status,
            enrolledAt: e.enrolledAt,
            completedAt: e.completedAt,
            completedLessonsCount: completedCount,
            totalLessonsCount: totalPublishedLessons,
            progressPercentage,
          };
        })
      );

      ApiResponse.success(res, {
        courseId: id,
        courseTitle: course.title,
        totalEnrollments: roster.length,
        enrollments: roster,
      });
    } catch (err) {
      next(err);
    }
  },

  async createCourseAnnouncement(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = (req.params.courseId || req.params.id) as string;
      const user = req.user!;
      const { title, content } = req.body;

      if (!title || !content) {
        throw ApiError.badRequest('Announcement title and content are required.');
      }

      const course = await prisma.course.findUnique({
        where: { id },
      });

      if (!course) {
        throw ApiError.notFound(`Course with ID ${id} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to post announcements for this course.');
      }

      const broadcastResult = await notificationService.broadcastCourseAnnouncement({
        courseId: id,
        title,
        content,
        actorId: user.id,
      });

      ApiResponse.success(
        res,
        {
          courseId: id,
          title,
          content,
          recipientsNotified: broadcastResult.count,
        },
        `Course announcement broadcast to ${broadcastResult.count} enrolled learner(s).`,
        201
      );
    } catch (err) {
      next(err);
    }
  },

  async getCourseAnnouncements(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = (req.params.courseId || req.params.id) as string;
      const user = req.user!;
      const page = Math.max(1, parseInt((req.query.page as string) || '1', 10));
      const limit = Math.min(50, Math.max(1, parseInt((req.query.limit as string) || '20', 10)));
      const skip = (page - 1) * limit;

      const course = await prisma.course.findUnique({
        where: { id },
        select: { id: true, title: true, instructorId: true, programmeId: true, publicationStatus: true },
      });

      if (!course) {
        throw ApiError.notFound(`Course with ID ${id} not found.`);
      }

      // Permission check:
      // - Instructor must be course owner or assigned programme trainer (or Admin)
      // - Student must be actively enrolled
      const isAssignedAnnouncementViewer =
        user.role === Role.INSTRUCTOR &&
        course.instructorId !== user.id &&
        (await isAssignedProgrammeTrainer(user.id, course.programmeId));
      if (user.role === Role.INSTRUCTOR && course.instructorId !== user.id && !isAssignedAnnouncementViewer) {
        throw ApiError.forbidden('You do not have permission to view announcements for this course.');
      }

      if (user.role === Role.STUDENT) {
        await assertStudentProgrammeApprovalForCourse(user, course.programmeId);
        const enrollment = await prisma.enrollment.findUnique({
          where: {
            userId_courseId: {
              userId: user.id,
              courseId: id,
            },
          },
        });
        if (!enrollment || enrollment.status === EnrollmentStatus.DROPPED) {
          throw ApiError.forbidden('Active enrollment required to view course announcements.');
        }
      }

      // Query announcements for this course (by foreign key courseId or legacy title prefix)
      const prefix = `[${course.title}]`;
      const whereClause: any = {
        type: NotificationType.ANNOUNCEMENT,
        OR: [
          { courseId: id },
          { courseId: null, content: { startsWith: prefix } },
        ],
      };

      if (user.role === Role.STUDENT) {
        whereClause.recipientId = user.id;
      }

      const [total, items] = await Promise.all([
        prisma.notification.count({ where: whereClause }),
        prisma.notification.findMany({
          where: whereClause,
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
      ]);

      ApiResponse.success(res, {
        courseId: id,
        courseTitle: course.title,
        announcements: items,
        total,
        page,
        totalPages: Math.ceil(total / limit) || 1,
      });
    } catch (err) {
      next(err);
    }
  },
};
