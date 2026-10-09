import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { ProgrammeStatus, Role } from '@prisma/client';
import { logger } from '../utils/logger.js';

export const programmeController = {
  async getProgrammes(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { programmeType, status, search } = req.query;
      const user = req.user;

      const whereClause: Record<string, unknown> = {};

      // If user is unauthenticated or a STUDENT, only show ACTIVE programmes
      if (!user || user.role === Role.STUDENT) {
        whereClause.status = ProgrammeStatus.ACTIVE;
      } else if (status && typeof status === 'string') {
        whereClause.status = status as ProgrammeStatus;
      }

      if (programmeType && typeof programmeType === 'string') {
        whereClause.programmeType = programmeType;
      }

      if (search && typeof search === 'string') {
        whereClause.OR = [
          { title: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ];
      }

      const programmes = await prisma.programme.findMany({
        where: whereClause,
        include: {
          _count: {
            select: { courses: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      ApiResponse.success(res, { programmes, total: programmes.length });
    } catch (err) {
      next(err);
    }
  },

  async getProgrammeById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user;

      const programme = await prisma.programme.findUnique({
        where: { id },
        include: {
          courses: {
            where:
              !user || user.role === Role.STUDENT
                ? { publicationStatus: 'PUBLISHED' }
                : undefined,
            select: {
              id: true,
              title: true,
              description: true,
              publicationStatus: true,
              instructor: {
                select: { id: true, name: true },
              },
              _count: {
                select: { modules: true, enrollments: true },
              },
            },
          },
          _count: {
            select: { courses: true },
          },
        },
      });

      if (!programme) {
        throw ApiError.notFound(`Programme with ID ${id} not found.`);
      }

      // If student/public and programme is not active
      if ((!user || user.role === Role.STUDENT) && programme.status !== ProgrammeStatus.ACTIVE) {
        throw ApiError.notFound(`Programme with ID ${id} is not currently active.`);
      }

      ApiResponse.success(res, { programme });
    } catch (err) {
      next(err);
    }
  },

  async createProgramme(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { title, description, programmeType, status } = req.body;

      const programme = await prisma.programme.create({
        data: {
          title,
          description,
          programmeType,
          status: status || ProgrammeStatus.ACTIVE,
        },
      });

      logger.info('Programme created successfully', {
        programmeId: programme.id,
        adminId: req.user?.id,
        programmeType: programme.programmeType,
      });

      ApiResponse.success(res, { programme }, 'Programme created successfully', 201);
    } catch (err) {
      next(err);
    }
  },

  async updateProgramme(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const { title, description, programmeType, status } = req.body;

      const existing = await prisma.programme.findUnique({ where: { id } });
      if (!existing) {
        throw ApiError.notFound(`Programme with ID ${id} not found.`);
      }

      const programme = await prisma.programme.update({
        where: { id },
        data: {
          ...(title !== undefined && { title }),
          ...(description !== undefined && { description }),
          ...(programmeType !== undefined && { programmeType }),
          ...(status !== undefined && { status }),
        },
      });

      logger.info('Programme updated', { programmeId: id, adminId: req.user?.id });

      ApiResponse.success(res, { programme }, 'Programme updated successfully');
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

      ApiResponse.success(res, { id }, 'Programme deleted successfully');
    } catch (err) {
      next(err);
    }
  },
};
