import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { Role } from '@prisma/client';
import { logger } from '../utils/logger.js';

export const curriculumController = {
  // -----------------------------------------------------------
  // Module Management
  // -----------------------------------------------------------

  async getCourseModules(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;

      const course = await prisma.course.findUnique({
        where: { id: courseId },
      });

      if (!course) {
        throw ApiError.notFound(`Course with ID ${courseId} not found.`);
      }

      const modules = await prisma.module.findMany({
        where: { courseId },
        orderBy: { ordering: 'asc' },
        include: {
          lessons: {
            orderBy: { ordering: 'asc' },
            select: {
              id: true,
              title: true,
              contentType: true,
              ordering: true,
              publicationStatus: true,
            },
          },
        },
      });

      ApiResponse.success(res, { modules, total: modules.length });
    } catch (err) {
      next(err);
    }
  },

  async createModule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const user = req.user!;
      const { title, description } = req.body;
      let ordering = req.body.ordering;

      const course = await prisma.course.findUnique({ where: { id: courseId } });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${courseId} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to add modules to this course.');
      }

      // Automatically calculate next ordering if not provided
      if (!ordering) {
        const lastModule = await prisma.module.findFirst({
          where: { courseId },
          orderBy: { ordering: 'desc' },
          select: { ordering: true },
        });
        ordering = (lastModule?.ordering ?? 0) + 1;
      }

      const moduleRecord = await prisma.module.create({
        data: {
          courseId,
          title,
          description: description || null,
          ordering,
        },
      });

      logger.info('Module created', { moduleId: moduleRecord.id, courseId, createdBy: user.id });

      ApiResponse.success(res, { module: moduleRecord }, 'Module created successfully', 201);
    } catch (err) {
      next(err);
    }
  },

  async updateModule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const moduleId = req.params.moduleId as string;
      const user = req.user!;
      const { title, description, ordering } = req.body;

      const moduleRecord = await prisma.module.findUnique({
        where: { id: moduleId },
        include: { course: true },
      });

      if (!moduleRecord || moduleRecord.courseId !== courseId) {
        throw ApiError.notFound(`Module with ID ${moduleId} not found in this course.`);
      }

      if (user.role === Role.INSTRUCTOR && moduleRecord.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to modify this module.');
      }

      const updated = await prisma.module.update({
        where: { id: moduleId },
        data: {
          ...(title !== undefined && { title }),
          ...(description !== undefined && { description }),
          ...(ordering !== undefined && { ordering }),
        },
      });

      logger.info('Module updated', { moduleId, courseId, updatedBy: user.id });

      ApiResponse.success(res, { module: updated }, 'Module updated successfully');
    } catch (err) {
      next(err);
    }
  },

  async deleteModule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const moduleId = req.params.moduleId as string;
      const user = req.user!;

      const moduleRecord = await prisma.module.findUnique({
        where: { id: moduleId },
        include: { course: true },
      });

      if (!moduleRecord || moduleRecord.courseId !== courseId) {
        throw ApiError.notFound(`Module with ID ${moduleId} not found in this course.`);
      }

      if (user.role === Role.INSTRUCTOR && moduleRecord.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to delete this module.');
      }

      await prisma.module.delete({ where: { id: moduleId } });

      logger.info('Module deleted', { moduleId, courseId, deletedBy: user.id });

      ApiResponse.success(res, { id: moduleId }, 'Module deleted successfully');
    } catch (err) {
      next(err);
    }
  },

  // -----------------------------------------------------------
  // Lesson Management
  // -----------------------------------------------------------

  async getLessonById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;

      const lesson = await prisma.lesson.findUnique({
        where: { id },
        include: {
          module: {
            include: {
              course: {
                select: { id: true, title: true, instructorId: true },
              },
            },
          },
        },
      });

      if (!lesson) {
        throw ApiError.notFound(`Lesson with ID ${id} not found.`);
      }

      const courseId = lesson.module.course.id;
      const isOwner = lesson.module.course.instructorId === user.id;
      const isAdmin = user.role === Role.ADMIN;

      // Access verification: user must be admin, course instructor, or enrolled student
      if (!isOwner && !isAdmin) {
        const enrollment = await prisma.enrollment.findUnique({
          where: {
            userId_courseId: {
              userId: user.id,
              courseId,
            },
          },
        });

        if (!enrollment || enrollment.status === 'DROPPED') {
          throw ApiError.forbidden(
            'Enrollment required. You must enroll in this course to view lesson learning materials.',
            'ENROLLMENT_REQUIRED'
          );
        }
      }

      // Fetch progress for this student
      const progress = await prisma.lessonProgress.findUnique({
        where: {
          userId_lessonId: {
            userId: user.id,
            lessonId: id,
          },
        },
      });

      ApiResponse.success(res, {
        lesson: {
          id: lesson.id,
          moduleId: lesson.moduleId,
          courseId: lesson.module.courseId,
          title: lesson.title,
          contentType: lesson.contentType,
          contentRef: lesson.contentRef,
          ordering: lesson.ordering,
          publicationStatus: lesson.publicationStatus,
          isCompleted: progress?.isCompleted ?? false,
          completedAt: progress?.completedAt ?? null,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async createLesson(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const moduleId = req.params.moduleId as string;
      const user = req.user!;
      const { title, contentType, contentRef, publicationStatus } = req.body;
      let ordering = req.body.ordering;

      const moduleRecord = await prisma.module.findUnique({
        where: { id: moduleId },
        include: { course: true },
      });

      if (!moduleRecord) {
        throw ApiError.notFound(`Module with ID ${moduleId} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && moduleRecord.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to add lessons to this course.');
      }

      if (!ordering) {
        const lastLesson = await prisma.lesson.findFirst({
          where: { moduleId },
          orderBy: { ordering: 'desc' },
          select: { ordering: true },
        });
        ordering = (lastLesson?.ordering ?? 0) + 1;
      }

      const lesson = await prisma.lesson.create({
        data: {
          moduleId,
          title,
          contentType,
          contentRef,
          ordering,
          publicationStatus: publicationStatus || 'PUBLISHED',
        },
      });

      logger.info('Lesson created', { lessonId: lesson.id, moduleId, createdBy: user.id });

      ApiResponse.success(res, { lesson }, 'Lesson created successfully', 201);
    } catch (err) {
      next(err);
    }
  },

  async updateLesson(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;
      const { title, contentType, contentRef, ordering, publicationStatus } = req.body;

      const lesson = await prisma.lesson.findUnique({
        where: { id },
        include: {
          module: {
            include: { course: true },
          },
        },
      });

      if (!lesson) {
        throw ApiError.notFound(`Lesson with ID ${id} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && lesson.module.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to modify this lesson.');
      }

      const updated = await prisma.lesson.update({
        where: { id },
        data: {
          ...(title !== undefined && { title }),
          ...(contentType !== undefined && { contentType }),
          ...(contentRef !== undefined && { contentRef }),
          ...(ordering !== undefined && { ordering }),
          ...(publicationStatus !== undefined && { publicationStatus }),
        },
      });

      logger.info('Lesson updated', { lessonId: id, updatedBy: user.id });

      ApiResponse.success(res, { lesson: updated }, 'Lesson updated successfully');
    } catch (err) {
      next(err);
    }
  },

  async deleteLesson(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;

      const lesson = await prisma.lesson.findUnique({
        where: { id },
        include: {
          module: {
            include: { course: true },
          },
        },
      });

      if (!lesson) {
        throw ApiError.notFound(`Lesson with ID ${id} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && lesson.module.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to delete this lesson.');
      }

      await prisma.lesson.delete({ where: { id } });

      logger.info('Lesson deleted', { lessonId: id, deletedBy: user.id });

      ApiResponse.success(res, { id }, 'Lesson deleted successfully');
    } catch (err) {
      next(err);
    }
  },
};
