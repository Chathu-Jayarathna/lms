import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { CourseVisibility, EnrollmentStatus, ProgrammeStatus, PublicationStatus, Role } from '@prisma/client';
import { logger } from '../utils/logger.js';
import {
  formatProgrammeEnrollmentStatusLabel,
  serializeProgrammeEnrollment,
} from './programmeEnrollmentController.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function recordProgrammeAudit(
  actorId: string | undefined,
  action: string,
  entityId: string,
  metadata: Record<string, unknown>
): Promise<void> {
  if (!actorId) return;
  try {
    await prisma.auditLog.create({
      data: {
        actorId,
        action,
        entityType: 'Programme',
        entityId,
        metadata: JSON.stringify(metadata),
      },
    });
  } catch {
    // Non-blocking audit log failure
  }
}

export const programmeController = {
  async getProgrammeFilters(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user;
      const whereClause: Record<string, unknown> = {};
      if (!user || user.role !== Role.ADMIN) {
        whereClause.status = ProgrammeStatus.ACTIVE;
      }

      const rows = await prisma.programme.findMany({
        where: whereClause,
        select: {
          certificationCategory: true,
          certificationLevel: true,
          programmeType: true,
        },
        orderBy: [{ displayOrder: 'asc' }, { title: 'asc' }],
      });

      const categoryMap = new Map<string, number>();
      const levelMap = new Map<string, number>();

      for (const r of rows) {
        if (r.certificationCategory) {
          categoryMap.set(r.certificationCategory, (categoryMap.get(r.certificationCategory) || 0) + 1);
        }
        if (r.certificationLevel) {
          levelMap.set(r.certificationLevel, (levelMap.get(r.certificationLevel) || 0) + 1);
        }
      }

      const posterLevelOrder = ['Fundamentals', 'Role-based', 'Specialty', 'Business'];
      const levels = Array.from(levelMap.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => {
          const ia = posterLevelOrder.indexOf(a.name);
          const ib = posterLevelOrder.indexOf(b.name);
          if (ia !== -1 && ib !== -1) return ia - ib;
          if (ia !== -1) return -1;
          if (ib !== -1) return 1;
          return a.name.localeCompare(b.name);
        });

      const categories = Array.from(categoryMap.entries()).map(([name, count]) => ({ name, count }));

      ApiResponse.success(res, { categories, levels });
    } catch (err) {
      next(err);
    }
  },

  async getProgrammes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        programmeType,
        status,
        departmentId,
        certificationCategory,
        certificationLevel,
        search,
        sortBy = 'displayOrder',
        sortOrder = 'asc',
        page = 1,
        limit = 24,
      } = req.query as Record<string, any>;
      const user = req.user;

      const whereClause: Record<string, unknown> = {};

      // Enforce visibility on database query: only ADMIN users may view non-ACTIVE (DRAFT/ARCHIVED) programmes
      if (!user || user.role !== Role.ADMIN) {
        whereClause.status = ProgrammeStatus.ACTIVE;
      } else if (status && typeof status === 'string') {
        whereClause.status = status as ProgrammeStatus;
      }

      if (programmeType && typeof programmeType === 'string') {
        whereClause.programmeType = programmeType;
      }

      if (departmentId && typeof departmentId === 'string') {
        whereClause.departmentId = departmentId;
      }

      if (certificationCategory && typeof certificationCategory === 'string') {
        whereClause.certificationCategory = certificationCategory;
      }

      if (certificationLevel && typeof certificationLevel === 'string') {
        whereClause.certificationLevel = certificationLevel;
      }

      if (search && typeof search === 'string' && search.trim()) {
        const q = search.trim();
        whereClause.OR = [
          { title: { contains: q, mode: 'insensitive' } },
          { shortDescription: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
          { code: { contains: q, mode: 'insensitive' } },
          { certificationCategory: { contains: q, mode: 'insensitive' } },
          { certificationLevel: { contains: q, mode: 'insensitive' } },
          { targetRole: { contains: q, mode: 'insensitive' } },
          {
            certifications: {
              some: {
                OR: [
                  { examCode: { contains: q, mode: 'insensitive' } },
                  { title: { contains: q, mode: 'insensitive' } },
                ],
              },
            },
          },
        ];
      }

      const includeStaff = Boolean(user && (user.role === Role.ADMIN || user.role === Role.INSTRUCTOR));
      const parsedPage = Math.max(1, Number(page) || 1);
      const parsedLimit = Math.min(100, Math.max(1, Number(limit) || 24));
      const skip = (parsedPage - 1) * parsedLimit;

      const orderDirection = sortOrder === 'desc' ? 'desc' : 'asc';
      let orderByClause: Array<Record<string, unknown>> = [
        { displayOrder: 'asc' },
        { createdAt: 'desc' },
      ];
      if (sortBy === 'title') {
        orderByClause = [{ title: orderDirection }, { displayOrder: 'asc' }];
      } else if (sortBy === 'createdAt') {
        orderByClause = [{ createdAt: orderDirection }];
      } else if (sortBy === 'updatedAt') {
        orderByClause = [{ updatedAt: orderDirection }];
      } else if (sortBy === 'coursesCount') {
        orderByClause = [{ courses: { _count: orderDirection } }, { displayOrder: 'asc' }];
      } else {
        orderByClause = [{ displayOrder: orderDirection }, { title: 'asc' }];
      }

      const [totalCount, rawProgrammes] = await Promise.all([
        typeof (prisma.programme as any).count === 'function'
          ? prisma.programme.count({ where: whereClause })
          : Promise.resolve(null),
        prisma.programme.findMany({
          where: whereClause,
          include: {
            department: {
              select: { id: true, name: true, code: true },
            },
            createdBy: {
              select: { id: true, name: true },
            },
            certifications: {
              orderBy: { displayOrder: 'asc' },
            },
            requiredPrerequisites: {
              include: {
                prerequisiteProgramme: {
                  select: {
                    id: true,
                    code: true,
                    title: true,
                    certificationCategory: true,
                    certificationLevel: true,
                    status: true,
                  },
                },
              },
            },
            courses: {
              where: !user || user.role === Role.STUDENT ? { publicationStatus: PublicationStatus.PUBLISHED } : undefined,
              select: { id: true, publicationStatus: true },
            },
            ...(includeStaff
              ? {
                  trainerAssignments: {
                    include: {
                      trainer: {
                        select: {
                          id: true,
                          name: true,
                          email: true,
                          role: true,
                          trainerApprovalStatus: true,
                        },
                      },
                    },
                    orderBy: { assignedAt: 'asc' },
                  },
                }
              : {}),
            _count: {
              select: { courses: true, cohorts: true, trainerAssignments: true, certifications: true },
            },
          },
          orderBy: orderByClause as any,
          skip,
          take: parsedLimit,
        }),
      ]);

      const studentEnrollmentsMap = new Map<string, { status: string; requestedAt: Date }>();
      if (user?.role === Role.STUDENT && typeof (prisma as any).programmeEnrollment?.findMany === 'function') {
        try {
          const rows = await (prisma as any).programmeEnrollment.findMany({
            where: { studentId: user.id },
            select: { programmeId: true, status: true, requestedAt: true },
          });
          if (Array.isArray(rows)) {
            for (const row of rows) {
              studentEnrollmentsMap.set(row.programmeId, {
                status: row.status,
                requestedAt: row.requestedAt,
              });
            }
          }
        } catch {
          // Graceful fallback
        }
      }

      const programmes = rawProgrammes.map((prog: any) => {
        const visibleCourseCount = Array.isArray(prog.courses)
          ? prog.courses.length
          : prog._count?.courses ?? 0;
        const publishedCourseCount = Array.isArray(prog.courses)
          ? prog.courses.filter((c: any) => c.publicationStatus === PublicationStatus.PUBLISHED).length
          : prog._count?.courses ?? 0;
        const myRow = studentEnrollmentsMap.get(prog.id);
        const myEnrollmentStatus = myRow ? myRow.status : 'NOT_ENROLLED';

        const { courses: _omitList, ...rest } = prog;
        return {
          ...rest,
          publishedCourseCount,
          visibleCourseCount,
          ...(user?.role === Role.STUDENT
            ? {
                myEnrollmentStatus,
                myEnrollmentStatusLabel: formatProgrammeEnrollmentStatusLabel(myEnrollmentStatus),
              }
            : {}),
        };
      });

      const total = totalCount !== null ? totalCount : programmes.length;
      const totalPages = Math.max(1, Math.ceil(total / parsedLimit));

      ApiResponse.success(res, {
        programmes,
        total,
        pagination: {
          page: parsedPage,
          limit: parsedLimit,
          total,
          totalPages,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async getProgrammeById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const idOrCode = req.params.id as string;
      const user = req.user;

      const lookupWhere = UUID_REGEX.test(idOrCode) ? { id: idOrCode } : { code: idOrCode };

      let courseWhereClause: Record<string, unknown> | undefined;
      if (!user) {
        courseWhereClause = {
          publicationStatus: PublicationStatus.PUBLISHED,
          visibility: CourseVisibility.PUBLIC,
        };
      } else if (user.role === Role.STUDENT) {
        courseWhereClause = {
          publicationStatus: PublicationStatus.PUBLISHED,
          OR: [
            { visibility: CourseVisibility.PUBLIC },
            {
              enrollments: {
                some: {
                  userId: user.id,
                  status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] },
                },
              },
            },
            {
              programme: {
                cohorts: {
                  some: {
                    members: { some: { userId: user.id } },
                  },
                },
              },
            },
          ],
        };
      } else if (user.role === Role.INSTRUCTOR) {
        courseWhereClause = {
          OR: [
            { publicationStatus: PublicationStatus.PUBLISHED },
            { instructorId: user.id },
          ],
        };
      }

      const programme = await prisma.programme.findUnique({
        where: lookupWhere as any,
        include: {
          department: {
            select: { id: true, name: true, code: true },
          },
          createdBy: {
            select: { id: true, name: true },
          },
          updatedBy: {
            select: { id: true, name: true },
          },
          certifications: {
            orderBy: { displayOrder: 'asc' },
          },
          requiredPrerequisites: {
            include: {
              prerequisiteProgramme: {
                select: {
                  id: true,
                  code: true,
                  title: true,
                  shortDescription: true,
                  certificationCategory: true,
                  certificationLevel: true,
                  estimatedDurationHours: true,
                  status: true,
                },
              },
            },
          },
          prerequisiteFor: {
            include: {
              programme: {
                select: {
                  id: true,
                  code: true,
                  title: true,
                  shortDescription: true,
                  certificationCategory: true,
                  certificationLevel: true,
                  estimatedDurationHours: true,
                  status: true,
                },
              },
            },
          },
          competencyMappings: {
            include: {
              competency: {
                select: { id: true, code: true, name: true, description: true },
              },
            },
          },
          learningPaths: {
            where: !user || user.role === Role.STUDENT ? { status: PublicationStatus.PUBLISHED } : undefined,
            include: {
              courses: {
                orderBy: { stepOrder: 'asc' },
                include: {
                  course: {
                    select: {
                      id: true,
                      title: true,
                      category: true,
                      difficultyLevel: true,
                      estimatedDurationMinutes: true,
                      publicationStatus: true,
                    },
                  },
                },
              },
            },
            orderBy: { createdAt: 'asc' },
          },
          courses: {
            where: courseWhereClause as any,
            select: {
              id: true,
              title: true,
              description: true,
              category: true,
              difficultyLevel: true,
              estimatedDurationMinutes: true,
              visibility: true,
              enrollmentMode: true,
              approvalStatus: true,
              publicationStatus: true,
              learningObjectives: true,
              instructor: {
                select: { id: true, name: true },
              },
              _count: {
                select: { modules: true, enrollments: true, quizzes: true },
              },
            },
            orderBy: [{ createdAt: 'asc' }, { title: 'asc' }],
          },
          _count: {
            select: { courses: true, cohorts: true, trainerAssignments: true, certifications: true },
          },
        },
      });

      if (!programme) {
        throw ApiError.notFound(`Programme with ID ${idOrCode} not found.`);
      }

      // Only ADMIN may view non-ACTIVE (DRAFT / ARCHIVED) programmes
      if ((!user || user.role !== Role.ADMIN) && programme.status !== ProgrammeStatus.ACTIVE) {
        throw ApiError.notFound(`Programme with ID ${idOrCode} is not currently active.`);
      }

      let myEnrollment = serializeProgrammeEnrollment(null);
      let isLockedByProgramme = false;
      if (user?.role === Role.STUDENT && typeof (prisma as any).programmeEnrollment?.findUnique === 'function') {
        try {
          const row = await (prisma as any).programmeEnrollment.findUnique({
            where: {
              studentId_programmeId: {
                studentId: user.id,
                programmeId: programme.id,
              },
            },
            include: {
              reviewedBy: { select: { id: true, name: true } },
            },
          });
          myEnrollment = serializeProgrammeEnrollment(row);
          isLockedByProgramme = myEnrollment.status !== 'APPROVED';
        } catch {
          isLockedByProgramme = true;
        }
      }

      ApiResponse.success(res, {
        programme: {
          ...programme,
          ...(user?.role === Role.STUDENT
            ? {
                myEnrollment,
                isLockedByProgramme,
              }
            : {}),
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async createProgramme(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        code,
        title,
        shortDescription,
        description,
        programmeType,
        certificationCategory,
        certificationLevel,
        targetRole,
        learningObjectives,
        skillsCovered,
        prerequisitesSummary,
        estimatedDurationHours,
        iconName,
        imageUrl,
        displayOrder,
        status,
        organizationId,
        departmentId,
        certifications,
        prerequisiteProgrammeIds,
      } = req.body;

      if (code && typeof (prisma.programme as any).findFirst === 'function') {
        const duplicateCode = await prisma.programme.findFirst({
          where: { code: { equals: code, mode: 'insensitive' } },
          select: { id: true },
        });
        if (duplicateCode) {
          throw ApiError.conflict(`A programme with code "${code}" already exists.`);
        }
      }

      if (typeof (prisma.programme as any).findFirst === 'function') {
        const duplicateTitle = await prisma.programme.findFirst({
          where: { title: { equals: title, mode: 'insensitive' } },
          select: { id: true },
        });
        if (duplicateTitle) {
          throw ApiError.conflict(`A programme titled "${title}" already exists.`);
        }
      }

      const targetStatus = status || ProgrammeStatus.ACTIVE;
      const now = new Date();

      const programme = await prisma.programme.create({
        data: {
          ...(code !== undefined && { code }),
          title,
          ...(shortDescription !== undefined && { shortDescription }),
          description,
          programmeType,
          ...(certificationCategory !== undefined && { certificationCategory }),
          ...(certificationLevel !== undefined && { certificationLevel }),
          ...(targetRole !== undefined && { targetRole }),
          ...(learningObjectives !== undefined && { learningObjectives }),
          ...(skillsCovered !== undefined && { skillsCovered }),
          ...(prerequisitesSummary !== undefined && { prerequisitesSummary }),
          ...(estimatedDurationHours !== undefined && { estimatedDurationHours }),
          ...(iconName !== undefined && { iconName }),
          ...(imageUrl !== undefined && { imageUrl }),
          ...(displayOrder !== undefined && { displayOrder }),
          status: targetStatus,
          ...(targetStatus === ProgrammeStatus.ACTIVE && { publishedAt: now }),
          ...(targetStatus === ProgrammeStatus.ARCHIVED && { archivedAt: now }),
          ...(organizationId !== undefined && { organizationId }),
          ...(departmentId !== undefined && { departmentId }),
          createdById: req.user?.id || null,
          updatedById: req.user?.id || null,
          ...(Array.isArray(certifications) && certifications.length > 0
            ? {
                certifications: {
                  create: certifications.map((c: any, idx: number) => ({
                    examCode: c.examCode,
                    title: c.title,
                    certificationType: c.certificationType || 'Microsoft technical',
                    level: c.level,
                    isExpert: Boolean(c.isExpert),
                    hasPrerequisites: Boolean(c.hasPrerequisites),
                    isNew: Boolean(c.isNew),
                    displayOrder: c.displayOrder ?? idx + 1,
                  })),
                },
              }
            : {}),
          ...(Array.isArray(prerequisiteProgrammeIds) && prerequisiteProgrammeIds.length > 0
            ? {
                requiredPrerequisites: {
                  create: prerequisiteProgrammeIds.map((prereqId: string) => ({
                    prerequisiteProgrammeId: prereqId,
                    relationType: 'RECOMMENDED',
                  })),
                },
              }
            : {}),
        },
        include: {
          certifications: { orderBy: { displayOrder: 'asc' } },
          _count: { select: { courses: true, cohorts: true, trainerAssignments: true, certifications: true } },
        },
      });

      logger.info('Programme created successfully', {
        programmeId: programme.id,
        adminId: req.user?.id,
        programmeType: programme.programmeType,
      });

      await recordProgrammeAudit(req.user?.id, 'PROGRAMME_CREATED', programme.id, {
        title: programme.title,
        code: (programme as any).code,
        programmeType: programme.programmeType,
        status: programme.status,
      });

      ApiResponse.success(res, { programme }, 'Programme created successfully', 201);
    } catch (err) {
      next(err);
    }
  },

  async updateProgramme(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const {
        code,
        title,
        shortDescription,
        description,
        programmeType,
        certificationCategory,
        certificationLevel,
        targetRole,
        learningObjectives,
        skillsCovered,
        prerequisitesSummary,
        estimatedDurationHours,
        iconName,
        imageUrl,
        displayOrder,
        status,
        organizationId,
        departmentId,
        certifications,
        prerequisiteProgrammeIds,
      } = req.body;

      const existing = await prisma.programme.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound(`Programme with ID ${id} not found.`);
      }

      if (code && typeof (prisma.programme as any).findFirst === 'function') {
        const conflict = await prisma.programme.findFirst({
          where: { code: { equals: code, mode: 'insensitive' }, id: { not: id } },
          select: { id: true },
        });
        if (conflict) {
          throw ApiError.conflict(`Another programme already uses code "${code}".`);
        }
      }

      const now = new Date();
      const statusTimestamps: Record<string, unknown> = {};
      if (status && status !== existing.status) {
        if (status === ProgrammeStatus.ACTIVE) {
          statusTimestamps.publishedAt = now;
          statusTimestamps.archivedAt = null;
        } else if (status === ProgrammeStatus.ARCHIVED) {
          statusTimestamps.archivedAt = now;
        }
      }

      const programme = await prisma.programme.update({
        where: { id },
        data: {
          ...(code !== undefined && { code }),
          ...(title !== undefined && { title }),
          ...(shortDescription !== undefined && { shortDescription }),
          ...(description !== undefined && { description }),
          ...(programmeType !== undefined && { programmeType }),
          ...(certificationCategory !== undefined && { certificationCategory }),
          ...(certificationLevel !== undefined && { certificationLevel }),
          ...(targetRole !== undefined && { targetRole }),
          ...(learningObjectives !== undefined && { learningObjectives }),
          ...(skillsCovered !== undefined && { skillsCovered }),
          ...(prerequisitesSummary !== undefined && { prerequisitesSummary }),
          ...(estimatedDurationHours !== undefined && { estimatedDurationHours }),
          ...(iconName !== undefined && { iconName }),
          ...(imageUrl !== undefined && { imageUrl }),
          ...(displayOrder !== undefined && { displayOrder }),
          ...(status !== undefined && { status }),
          ...statusTimestamps,
          ...(organizationId !== undefined && { organizationId }),
          ...(departmentId !== undefined && { departmentId }),
          ...(req.user?.id && { updatedById: req.user.id }),
          ...(Array.isArray(certifications)
            ? {
                certifications: {
                  deleteMany: {},
                  create: certifications.map((c: any, idx: number) => ({
                    examCode: c.examCode,
                    title: c.title,
                    certificationType: c.certificationType || 'Microsoft technical',
                    level: c.level,
                    isExpert: Boolean(c.isExpert),
                    hasPrerequisites: Boolean(c.hasPrerequisites),
                    isNew: Boolean(c.isNew),
                    displayOrder: c.displayOrder ?? idx + 1,
                  })),
                },
              }
            : {}),
          ...(Array.isArray(prerequisiteProgrammeIds)
            ? {
                requiredPrerequisites: {
                  deleteMany: {},
                  create: prerequisiteProgrammeIds
                    .filter((prereqId: string) => prereqId !== id)
                    .map((prereqId: string) => ({
                      prerequisiteProgrammeId: prereqId,
                      relationType: 'RECOMMENDED',
                    })),
                },
              }
            : {}),
        },
        include: {
          certifications: { orderBy: { displayOrder: 'asc' } },
          _count: { select: { courses: true, cohorts: true, trainerAssignments: true, certifications: true } },
        },
      });

      logger.info('Programme updated', { programmeId: id, adminId: req.user?.id });

      await recordProgrammeAudit(req.user?.id, 'PROGRAMME_UPDATED', programme.id, {
        previous: {
          title: existing.title,
          programmeType: existing.programmeType,
          status: existing.status,
        },
        updated: {
          title: programme.title,
          programmeType: programme.programmeType,
          status: programme.status,
        },
      });

      ApiResponse.success(res, { programme }, 'Programme updated successfully');
    } catch (err) {
      next(err);
    }
  },

  async publishProgramme(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const existing = await prisma.programme.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound(`Programme with ID ${id} not found.`);
      }

      const programme = await prisma.programme.update({
        where: { id },
        data: {
          status: ProgrammeStatus.ACTIVE,
          publishedAt: new Date(),
          archivedAt: null,
          ...(req.user?.id && { updatedById: req.user.id }),
        },
      });

      await recordProgrammeAudit(req.user?.id, 'PROGRAMME_PUBLISHED', id, {
        title: programme.title,
        previousStatus: existing.status,
        newStatus: programme.status,
      });

      ApiResponse.success(res, { programme }, 'Programme published successfully');
    } catch (err) {
      next(err);
    }
  },

  async unpublishProgramme(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const existing = await prisma.programme.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound(`Programme with ID ${id} not found.`);
      }

      const programme = await prisma.programme.update({
        where: { id },
        data: {
          status: ProgrammeStatus.DRAFT,
          ...(req.user?.id && { updatedById: req.user.id }),
        },
      });

      await recordProgrammeAudit(req.user?.id, 'PROGRAMME_UNPUBLISHED', id, {
        title: programme.title,
        previousStatus: existing.status,
        newStatus: programme.status,
      });

      ApiResponse.success(res, { programme }, 'Programme moved to draft');
    } catch (err) {
      next(err);
    }
  },

  async archiveProgramme(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const existing = await prisma.programme.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound(`Programme with ID ${id} not found.`);
      }

      const programme = await prisma.programme.update({
        where: { id },
        data: {
          status: ProgrammeStatus.ARCHIVED,
          archivedAt: new Date(),
          ...(req.user?.id && { updatedById: req.user.id }),
        },
      });

      await recordProgrammeAudit(req.user?.id, 'PROGRAMME_ARCHIVED', id, {
        title: programme.title,
        previousStatus: existing.status,
        newStatus: programme.status,
      });

      ApiResponse.success(res, { programme }, 'Programme archived safely');
    } catch (err) {
      next(err);
    }
  },

  async assignCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const { courseIds, mode = 'REPLACE' } = req.body as {
        courseIds: string[];
        mode?: 'REPLACE' | 'ADD' | 'REMOVE';
      };

      const existing = await prisma.programme.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound(`Programme with ID ${id} not found.`);
      }

      if (courseIds.length > 0) {
        const foundCourses = await prisma.course.findMany({
          where: { id: { in: courseIds } },
          select: { id: true },
        });
        const foundSet = new Set(foundCourses.map((c) => c.id));
        const missing = courseIds.filter((cid) => !foundSet.has(cid));
        if (missing.length > 0) {
          throw ApiError.notFound(`Courses not found: ${missing.join(', ')}`);
        }
      }

      await prisma.$transaction(async (tx) => {
        if (mode === 'REPLACE') {
          await tx.course.updateMany({
            where: { programmeId: id, ...(courseIds.length > 0 ? { id: { notIn: courseIds } } : {}) },
            data: { programmeId: null },
          });
          if (courseIds.length > 0) {
            await tx.course.updateMany({
              where: { id: { in: courseIds } },
              data: { programmeId: id },
            });
          }
        } else if (mode === 'ADD' && courseIds.length > 0) {
          await tx.course.updateMany({
            where: { id: { in: courseIds } },
            data: { programmeId: id },
          });
        } else if (mode === 'REMOVE' && courseIds.length > 0) {
          await tx.course.updateMany({
            where: { id: { in: courseIds }, programmeId: id },
            data: { programmeId: null },
          });
        }
      });

      const updated = await prisma.programme.findUnique({
        where: { id },
        include: {
          courses: {
            select: {
              id: true,
              title: true,
              category: true,
              difficultyLevel: true,
              publicationStatus: true,
              visibility: true,
            },
          },
          _count: { select: { courses: true, cohorts: true, trainerAssignments: true, certifications: true } },
        },
      });

      await recordProgrammeAudit(req.user?.id, 'PROGRAMME_COURSES_UPDATED', id, {
        mode,
        courseIds,
      });

      ApiResponse.success(res, { programme: updated }, 'Programme courses updated successfully');
    } catch (err) {
      next(err);
    }
  },

  async removeCourseFromProgramme(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const courseId = req.params.courseId as string;

      const existing = await prisma.programme.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound(`Programme with ID ${id} not found.`);
      }

      await prisma.course.updateMany({
        where: { id: courseId, programmeId: id },
        data: { programmeId: null },
      });

      await recordProgrammeAudit(req.user?.id, 'PROGRAMME_COURSE_REMOVED', id, { courseId });

      ApiResponse.success(res, { programmeId: id, courseId }, 'Course detached from programme');
    } catch (err) {
      next(err);
    }
  },

  async reorderProgrammes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { items } = req.body as { items: Array<{ id: string; displayOrder: number }> };

      await prisma.$transaction(
        items.map((item) =>
          prisma.programme.update({
            where: { id: item.id },
            data: {
              displayOrder: item.displayOrder,
              ...(req.user?.id && { updatedById: req.user.id }),
            },
          })
        )
      );

      await recordProgrammeAudit(req.user?.id, 'PROGRAMMES_REORDERED', items[0]?.id || 'batch', {
        count: items.length,
      });

      ApiResponse.success(res, { updatedCount: items.length }, 'Programme ordering updated');
    } catch (err) {
      next(err);
    }
  },

  async deleteProgramme(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;

      const existing = await prisma.programme.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound(`Programme with ID ${id} not found.`);
      }

      await prisma.programme.delete({ where: { id } });

      logger.info('Programme deleted', { programmeId: id, adminId: req.user?.id });

      await recordProgrammeAudit(req.user?.id, 'PROGRAMME_DELETED', id, {
        title: existing.title,
        programmeType: existing.programmeType,
      });

      ApiResponse.success(res, { id }, 'Programme deleted successfully');
    } catch (err) {
      next(err);
    }
  },
};
