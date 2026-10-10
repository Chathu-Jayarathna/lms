import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { EnrollmentStatus, PublicationStatus, Role } from '@prisma/client';
import { logger } from '../utils/logger.js';

export const curriculumController = {
  // -----------------------------------------------------------
  // Module Management
  // -----------------------------------------------------------

  async getCourseModules(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = (req.params.courseId || req.params.id) as string;
      const user = req.user;

      const course = await prisma.course.findUnique({
        where: { id: courseId },
      });

      if (!course) {
        throw ApiError.notFound(`Course with ID ${courseId} not found.`);
      }

      const isOwner = user?.id === course.instructorId;
      const isAdmin = user?.role === Role.ADMIN;
      const isPrivileged = isOwner || isAdmin;

      // Check if student is actively enrolled
      let isEnrolled = false;
      let completedLessonIds: string[] = [];

      if (user && !isPrivileged) {
        const enrollment = await prisma.enrollment.findUnique({
          where: {
            userId_courseId: {
              userId: user.id,
              courseId,
            },
          },
        });

        if (enrollment && enrollment.status !== EnrollmentStatus.DROPPED) {
          isEnrolled = true;
          const userProgress = await prisma.lessonProgress.findMany({
            where: {
              userId: user.id,
              isCompleted: true,
              lesson: { module: { courseId } },
            },
            select: { lessonId: true },
          });
          completedLessonIds = userProgress.map((p) => p.lessonId);
        }
      }

      const hasContentAccess = isPrivileged || isEnrolled;

      const modules = await prisma.module.findMany({
        where: { courseId },
        orderBy: { ordering: 'asc' },
        include: {
          lessons: {
            where: !isPrivileged
              ? { publicationStatus: PublicationStatus.PUBLISHED }
              : undefined,
            orderBy: { ordering: 'asc' },
          },
        },
      });

      // Sanitize lessons based on content access
      const sanitizedModules = modules.map((m) => ({
        id: m.id,
        courseId: m.courseId,
        title: m.title,
        description: m.description,
        ordering: m.ordering,
        createdAt: m.createdAt,
        updatedAt: m.updatedAt,
        lessons: m.lessons.map((lesson) => ({
          id: lesson.id,
          moduleId: lesson.moduleId,
          title: lesson.title,
          contentType: lesson.contentType,
          ordering: lesson.ordering,
          publicationStatus: lesson.publicationStatus,
          isCompleted: completedLessonIds.includes(lesson.id),
          isLocked: !hasContentAccess,
          contentRef: hasContentAccess ? lesson.contentRef : null,
        })),
      }));

      ApiResponse.success(res, { modules: sanitizedModules, total: sanitizedModules.length });
    } catch (err) {
      next(err);
    }
  },

  async createModule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = (req.params.courseId || req.body.courseId) as string;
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

      if (ordering !== undefined && ordering !== null) {
        const existing = await prisma.module.findFirst({
          where: { courseId, ordering },
        });
        if (existing) {
          throw ApiError.badRequest(
            `Invalid module ordering: ordering position ${ordering} is already occupied in this course.`,
            'INVALID_ORDERING'
          );
        }
      } else {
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
      const moduleId = (req.params.moduleId || req.params.id) as string;
      const user = req.user!;
      const { title, description, ordering, publicationStatus } = req.body;

      const moduleRecord = await prisma.module.findUnique({
        where: { id: moduleId },
        include: { course: true },
      });

      if (!moduleRecord) {
        throw ApiError.notFound(`Module with ID ${moduleId} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && moduleRecord.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to modify this module.');
      }

      if (ordering !== undefined && ordering !== moduleRecord.ordering) {
        const existing = await prisma.module.findFirst({
          where: {
            courseId: moduleRecord.courseId,
            ordering,
            NOT: { id: moduleId },
          },
        });
        if (existing) {
          throw ApiError.badRequest(
            `Invalid module ordering: ordering position ${ordering} is already occupied in this course.`,
            'INVALID_ORDERING'
          );
        }
      }

      const updated = await prisma.$transaction(async (tx) => {
        // If publicationStatus is provided, cascade to all lessons in the module
        if (publicationStatus !== undefined) {
          await tx.lesson.updateMany({
            where: { moduleId },
            data: { publicationStatus },
          });
        }

        return tx.module.update({
          where: { id: moduleId },
          data: {
            ...(title !== undefined && { title }),
            ...(description !== undefined && { description }),
            ...(ordering !== undefined && { ordering }),
          },
          include: {
            lessons: { orderBy: { ordering: 'asc' } },
          },
        });
      });

      logger.info('Module updated', { moduleId, updatedBy: user.id });

      ApiResponse.success(res, { module: updated }, 'Module updated successfully');
    } catch (err) {
      next(err);
    }
  },

  async publishModule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const moduleId = (req.params.moduleId || req.params.id) as string;
      const user = req.user!;

      const moduleRecord = await prisma.module.findUnique({
        where: { id: moduleId },
        include: { course: true },
      });

      if (!moduleRecord) {
        throw ApiError.notFound(`Module with ID ${moduleId} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && moduleRecord.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to publish this module.');
      }

      await prisma.lesson.updateMany({
        where: { moduleId },
        data: { publicationStatus: PublicationStatus.PUBLISHED },
      });

      logger.info('Module published', { moduleId, updatedBy: user.id });
      ApiResponse.success(res, { moduleId, status: PublicationStatus.PUBLISHED }, 'Module published successfully');
    } catch (err) {
      next(err);
    }
  },

  async archiveModule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const moduleId = (req.params.moduleId || req.params.id) as string;
      const user = req.user!;

      const moduleRecord = await prisma.module.findUnique({
        where: { id: moduleId },
        include: { course: true },
      });

      if (!moduleRecord) {
        throw ApiError.notFound(`Module with ID ${moduleId} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && moduleRecord.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to archive this module.');
      }

      await prisma.lesson.updateMany({
        where: { moduleId },
        data: { publicationStatus: PublicationStatus.ARCHIVED },
      });

      logger.info('Module archived', { moduleId, updatedBy: user.id });
      ApiResponse.success(res, { moduleId, status: PublicationStatus.ARCHIVED }, 'Module archived successfully');
    } catch (err) {
      next(err);
    }
  },

  async reorderModules(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = (req.params.courseId || req.body.courseId) as string;
      const user = req.user!;
      const { modules } = req.body as { modules: { moduleId: string; ordering: number }[] };

      const course = await prisma.course.findUnique({ where: { id: courseId } });
      if (!course) {
        throw ApiError.notFound(`Course with ID ${courseId} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to reorder modules in this course.');
      }

      const orderings = modules.map((m) => m.ordering);
      if (new Set(orderings).size !== orderings.length) {
        throw ApiError.badRequest('Duplicate ordering values provided in reorder request.', 'INVALID_ORDERING');
      }

      await prisma.$transaction(async (tx) => {
        for (let i = 0; i < modules.length; i++) {
          const mod = modules[i]!;
          await tx.module.update({
            where: { id: mod.moduleId },
            data: { ordering: -(i + 1000) },
          });
        }
        for (const item of modules) {
          await tx.module.update({
            where: { id: item.moduleId },
            data: { ordering: item.ordering },
          });
        }
      });

      logger.info('Modules reordered', { courseId, updatedBy: user.id });
      ApiResponse.success(res, { courseId, reordered: modules }, 'Modules reordered successfully');
    } catch (err) {
      next(err);
    }
  },

  async deleteModule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const moduleId = (req.params.moduleId || req.params.id) as string;
      const user = req.user!;

      const moduleRecord = await prisma.module.findUnique({
        where: { id: moduleId },
        include: { course: true },
      });

      if (!moduleRecord) {
        throw ApiError.notFound(`Module with ID ${moduleId} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && moduleRecord.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to delete this module.');
      }

      await prisma.module.delete({ where: { id: moduleId } });

      logger.info('Module deleted', { moduleId, courseId: moduleRecord.courseId, deletedBy: user.id });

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
      const id = (req.params.lessonId || req.params.id) as string;
      const user = req.user!;

      const lesson = await prisma.lesson.findUnique({
        where: { id },
        include: {
          module: {
            include: {
              course: {
                select: { id: true, title: true, instructorId: true, publicationStatus: true },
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
      const isPrivileged = isOwner || isAdmin;

      // Access verification: user must be admin, course instructor, or actively enrolled student
      if (!isPrivileged) {
        if (lesson.publicationStatus !== PublicationStatus.PUBLISHED) {
          throw ApiError.notFound(`Lesson with ID ${id} is not publicly available.`);
        }

        const enrollment = await prisma.enrollment.findUnique({
          where: {
            userId_courseId: {
              userId: user.id,
              courseId,
            },
          },
        });

        if (!enrollment || enrollment.status === EnrollmentStatus.DROPPED) {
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
          moduleTitle: lesson.module.title,
          courseTitle: lesson.module.course.title,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  async createLesson(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const moduleId = (req.params.moduleId || req.body.moduleId) as string;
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

      if (ordering !== undefined && ordering !== null) {
        const existing = await prisma.lesson.findFirst({
          where: { moduleId, ordering },
        });
        if (existing) {
          throw ApiError.badRequest(
            `Invalid lesson ordering: ordering position ${ordering} is already occupied in this module.`,
            'INVALID_ORDERING'
          );
        }
      } else {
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
          publicationStatus: publicationStatus || PublicationStatus.PUBLISHED,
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
      const id = (req.params.lessonId || req.params.id) as string;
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

      if (ordering !== undefined && ordering !== lesson.ordering) {
        const existing = await prisma.lesson.findFirst({
          where: {
            moduleId: lesson.moduleId,
            ordering,
            NOT: { id },
          },
        });
        if (existing) {
          throw ApiError.badRequest(
            `Invalid lesson ordering: ordering position ${ordering} is already occupied in this module.`,
            'INVALID_ORDERING'
          );
        }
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

  async publishLesson(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = (req.params.lessonId || req.params.id) as string;
      const user = req.user!;

      const lesson = await prisma.lesson.findUnique({
        where: { id },
        include: { module: { include: { course: true } } },
      });

      if (!lesson) {
        throw ApiError.notFound(`Lesson with ID ${id} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && lesson.module.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to publish this lesson.');
      }

      const updated = await prisma.lesson.update({
        where: { id },
        data: { publicationStatus: PublicationStatus.PUBLISHED },
      });

      logger.info('Lesson published', { lessonId: id, updatedBy: user.id });
      ApiResponse.success(res, { lesson: updated }, 'Lesson published successfully');
    } catch (err) {
      next(err);
    }
  },

  async archiveLesson(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = (req.params.lessonId || req.params.id) as string;
      const user = req.user!;

      const lesson = await prisma.lesson.findUnique({
        where: { id },
        include: { module: { include: { course: true } } },
      });

      if (!lesson) {
        throw ApiError.notFound(`Lesson with ID ${id} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && lesson.module.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to archive this lesson.');
      }

      const updated = await prisma.lesson.update({
        where: { id },
        data: { publicationStatus: PublicationStatus.ARCHIVED },
      });

      logger.info('Lesson archived', { lessonId: id, updatedBy: user.id });
      ApiResponse.success(res, { lesson: updated }, 'Lesson archived successfully');
    } catch (err) {
      next(err);
    }
  },

  async reorderLessons(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const moduleId = req.params.moduleId as string;
      const user = req.user!;
      const { lessons } = req.body as { lessons: { lessonId: string; ordering: number }[] };

      const moduleRecord = await prisma.module.findUnique({
        where: { id: moduleId },
        include: { course: true },
      });

      if (!moduleRecord) {
        throw ApiError.notFound(`Module with ID ${moduleId} not found.`);
      }

      if (user.role === Role.INSTRUCTOR && moduleRecord.course.instructorId !== user.id) {
        throw ApiError.forbidden('You do not have permission to reorder lessons in this module.');
      }

      const orderings = lessons.map((l) => l.ordering);
      if (new Set(orderings).size !== orderings.length) {
        throw ApiError.badRequest('Duplicate ordering values provided in reorder request.', 'INVALID_ORDERING');
      }

      await prisma.$transaction(async (tx) => {
        // Step 1: Temporarily shift to negative ordering to avoid collision
        for (let i = 0; i < lessons.length; i++) {
          const lsn = lessons[i]!;
          await tx.lesson.update({
            where: { id: lsn.lessonId },
            data: { ordering: -(i + 1000) },
          });
        }
        // Step 2: Apply desired orderings
        for (const item of lessons) {
          await tx.lesson.update({
            where: { id: item.lessonId },
            data: { ordering: item.ordering },
          });
        }
      });

      logger.info('Lessons reordered', { moduleId, updatedBy: user.id });
      ApiResponse.success(res, { moduleId, reordered: lessons }, 'Lessons reordered successfully');
    } catch (err) {
      next(err);
    }
  },

  async deleteLesson(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = (req.params.lessonId || req.params.id) as string;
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
