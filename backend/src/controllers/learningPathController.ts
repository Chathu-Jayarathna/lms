import { Request, Response, NextFunction } from 'express';
import { PublicationStatus, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';

export const learningPathController = {
  async listLearningPaths(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user;
      const programmeId = req.query.programmeId as string | undefined;
      const status = req.query.status as PublicationStatus | undefined;

      const whereClause: Record<string, unknown> = {};
      if (!user || user.role === Role.STUDENT) {
        whereClause.status = PublicationStatus.PUBLISHED;
      } else if (status) {
        whereClause.status = status;
      }

      if (programmeId) {
        whereClause.programmeId = programmeId;
      }

      const learningPaths = await prisma.learningPath.findMany({
        where: whereClause,
        include: {
          programme: { select: { id: true, title: true, programmeType: true } },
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
        orderBy: { createdAt: 'desc' },
      });

      ApiResponse.success(res, { learningPaths, total: learningPaths.length });
    } catch (err) {
      next(err);
    }
  },

  async getLearningPathById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user;

      const learningPath = await prisma.learningPath.findUnique({
        where: { id },
        include: {
          programme: { select: { id: true, title: true, programmeType: true } },
          courses: {
            orderBy: { stepOrder: 'asc' },
            include: {
              course: {
                select: {
                  id: true,
                  title: true,
                  description: true,
                  category: true,
                  difficultyLevel: true,
                  estimatedDurationMinutes: true,
                  publicationStatus: true,
                  instructor: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
      });

      if (!learningPath) {
        throw ApiError.notFound(`Learning path with ID ${id} not found.`);
      }

      if ((!user || user.role === Role.STUDENT) && learningPath.status !== PublicationStatus.PUBLISHED) {
        throw ApiError.notFound(`Learning path with ID ${id} is not publicly available.`);
      }

      ApiResponse.success(res, { learningPath });
    } catch (err) {
      next(err);
    }
  },

  async createLearningPath(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const {
        title,
        description,
        programmeId,
        difficultyLevel,
        estimatedHours,
        status,
        isDemo,
        courses,
      } = req.body as {
        title: string;
        description: string;
        programmeId?: string | null;
        difficultyLevel?: any;
        estimatedHours?: number | null;
        status?: PublicationStatus;
        isDemo?: boolean;
        courses?: Array<{ courseId: string; stepOrder: number; isRequired?: boolean }>;
      };

      if (programmeId) {
        const prog = await prisma.programme.findUnique({ where: { id: programmeId } });
        if (!prog) throw ApiError.notFound(`Programme with ID ${programmeId} not found.`);
      }

      if (courses && courses.length > 0) {
        const courseIds = courses.map((c) => c.courseId);
        const found = await prisma.course.findMany({
          where: { id: { in: courseIds } },
          select: { id: true },
        });
        if (found.length !== new Set(courseIds).size) {
          throw ApiError.badRequest('One or more specified courseId entries do not exist.', 'INVALID_COURSE');
        }
      }

      const learningPath = await prisma.learningPath.create({
        data: {
          title,
          description,
          programmeId: programmeId ?? null,
          ...(difficultyLevel && { difficultyLevel }),
          ...(estimatedHours !== undefined && { estimatedHours }),
          status: status ?? PublicationStatus.PUBLISHED,
          ...(isDemo !== undefined && { isDemo }),
          ...(courses &&
            courses.length > 0 && {
              courses: {
                create: courses.map((c) => ({
                  courseId: c.courseId,
                  stepOrder: c.stepOrder,
                  isRequired: c.isRequired ?? true,
                })),
              },
            }),
        },
        include: {
          programme: { select: { id: true, title: true } },
          courses: {
            orderBy: { stepOrder: 'asc' },
            include: { course: { select: { id: true, title: true, difficultyLevel: true } } },
          },
        },
      });

      try {
        await prisma.auditLog.create({
          data: {
            actorId: user.id,
            action: 'LEARNING_PATH_CREATED',
            entityType: 'LearningPath',
            entityId: learningPath.id,
            metadata: JSON.stringify({ title: learningPath.title, steps: courses?.length ?? 0 }),
          },
        });
      } catch {
        // Non-blocking audit
      }

      ApiResponse.created(res, { learningPath }, 'Learning path created successfully.');
    } catch (err) {
      next(err);
    }
  },

  async updateLearningPath(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;
      const {
        title,
        description,
        programmeId,
        difficultyLevel,
        estimatedHours,
        status,
        courses,
      } = req.body as {
        title?: string;
        description?: string;
        programmeId?: string | null;
        difficultyLevel?: any;
        estimatedHours?: number | null;
        status?: PublicationStatus;
        courses?: Array<{ courseId: string; stepOrder: number; isRequired?: boolean }>;
      };

      const existing = await prisma.learningPath.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound(`Learning path with ID ${id} not found.`);
      }

      const updated = await prisma.$transaction(async (tx) => {
        if (courses !== undefined) {
          await tx.learningPathCourse.deleteMany({ where: { learningPathId: id } });
          if (courses.length > 0) {
            await tx.learningPathCourse.createMany({
              data: courses.map((c) => ({
                learningPathId: id,
                courseId: c.courseId,
                stepOrder: c.stepOrder,
                isRequired: c.isRequired ?? true,
              })),
            });
          }
        }

        return tx.learningPath.update({
          where: { id },
          data: {
            ...(title !== undefined && { title }),
            ...(description !== undefined && { description }),
            ...(programmeId !== undefined && { programmeId }),
            ...(difficultyLevel !== undefined && { difficultyLevel }),
            ...(estimatedHours !== undefined && { estimatedHours }),
            ...(status !== undefined && { status }),
          },
          include: {
            programme: { select: { id: true, title: true } },
            courses: {
              orderBy: { stepOrder: 'asc' },
              include: { course: { select: { id: true, title: true, difficultyLevel: true } } },
            },
          },
        });
      });

      try {
        await prisma.auditLog.create({
          data: {
            actorId: user.id,
            action: 'LEARNING_PATH_UPDATED',
            entityType: 'LearningPath',
            entityId: id,
            metadata: JSON.stringify({ title: updated.title }),
          },
        });
      } catch {
        // Non-blocking audit
      }

      ApiResponse.success(res, { learningPath: updated }, 'Learning path updated successfully.');
    } catch (err) {
      next(err);
    }
  },

  async deleteLearningPath(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const existing = await prisma.learningPath.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound(`Learning path with ID ${id} not found.`);
      }

      await prisma.learningPath.delete({ where: { id } });
      ApiResponse.success(res, { deletedId: id }, 'Learning path deleted successfully.');
    } catch (err) {
      next(err);
    }
  },
};
