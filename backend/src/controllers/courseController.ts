import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { PublicationStatus, Role } from '@prisma/client';
import { logger } from '../utils/logger.js';

export const courseController = {
  async getCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        search,
        programmeId,
        instructorId,
        publicationStatus,
        page = 1,
        limit = 10,
      } = req.query as {
        search?: string;
        programmeId?: string;
        instructorId?: string;
        publicationStatus?: PublicationStatus;
        page?: number;
        limit?: number;
      };

      const user = req.user;
      const pageNum = Number(page) || 1;
      const limitNum = Number(limit) || 10;
      const skip = (pageNum - 1) * limitNum;

      // Base query building
      const whereClause: Record<string, unknown> = {};

      // Role-based visibility
      if (!user || user.role === Role.STUDENT) {
        whereClause.publicationStatus = PublicationStatus.PUBLISHED;
      } else if (user.role === Role.INSTRUCTOR) {
        if (publicationStatus) {
          whereClause.publicationStatus = publicationStatus;
        } else {
          // Instructors see published courses OR courses they authored
          whereClause.OR = [
            { publicationStatus: PublicationStatus.PUBLISHED },
            { instructorId: user.id },
          ];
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

      if (search) {
        const searchCondition = [
          { title: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ];
        if (whereClause.OR) {
          whereClause.AND = [{ OR: searchCondition }];
        } else {
          whereClause.OR = searchCondition;
        }
      }

      const [total, courses] = await Promise.all([
        prisma.course.count({ where: whereClause }),
        prisma.course.findMany({
          where: whereClause,
          skip,
          take: limitNum,
          orderBy: { createdAt: 'desc' },
          include: {
            instructor: {
              select: { id: true, name: true, email: true },
            },
            programme: {
              select: { id: true, title: true, programmeType: true },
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

      ApiResponse.paginated(res, courses, total, pageNum, limitNum);
    } catch (err) {
      next(err);
    }
  },

  async getCourseById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user;

      const course = await prisma.course.findUnique({
        where: { id },
        include: {
          instructor: {
            select: { id: true, name: true, email: true },
          },
          programme: {
            select: { id: true, title: true, programmeType: true },
          },
          modules: {
            orderBy: { ordering: 'asc' },
            include: {
              lessons: {
                where:
                  !user || user.role === Role.STUDENT
                    ? { publicationStatus: PublicationStatus.PUBLISHED }
                    : undefined,
                orderBy: { ordering: 'asc' },
              },
            },
          },
          quizzes: {
            where:
              !user || user.role === Role.STUDENT
                ? { publicationStatus: PublicationStatus.PUBLISHED }
                : undefined,
            select: {
              id: true,
              title: true,
              instructions: true,
              timeLimitMinutes: true,
              maxAttempts: true,
              publicationStatus: true,
              _count: {
                select: { questions: true },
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

      // Check draft/archived access
      const isOwner = user?.id === course.instructorId;
      const isAdmin = user?.role === Role.ADMIN;
      if (course.publicationStatus !== PublicationStatus.PUBLISHED && !isOwner && !isAdmin) {
        throw ApiError.notFound(`Course with ID ${id} is not publicly available.`);
      }

      // Check enrollment status and lesson progress for user
      let isEnrolled = false;
      let enrollmentStatus: string | null = null;
      let completedLessonIds: string[] = [];

      if (user) {
        const enrollment = await prisma.enrollment.findUnique({
          where: {
            userId_courseId: {
              userId: user.id,
              courseId: id,
            },
          },
        });

        if (enrollment) {
          isEnrolled = true;
          enrollmentStatus = enrollment.status;

          // Fetch user's completed lessons for this course
          const userProgress = await prisma.lessonProgress.findMany({
            where: {
              userId: user.id,
              isCompleted: true,
              lesson: {
                module: {
                  courseId: id,
                },
              },
            },
            select: { lessonId: true },
          });

          completedLessonIds = userProgress.map((p) => p.lessonId);
        }
      }

      const hasContentAccess = isEnrolled || isOwner || isAdmin;

      // Calculate progress percentage
      const allLessons = course.modules.flatMap((m) => m.lessons);
      const totalLessonsCount = allLessons.length;
      const completedCount = completedLessonIds.length;
      const progressPercentage =
        totalLessonsCount > 0 ? Math.round((completedCount / totalLessonsCount) * 100) : 0;

      // Filter/sanitize lessons: hide contentRef for non-enrolled students
      const sanitizedModules = course.modules.map((m) => ({
        ...m,
        lessons: m.lessons.map((lesson) => {
          const isCompleted = completedLessonIds.includes(lesson.id);
          if (!hasContentAccess) {
            return {
              id: lesson.id,
              moduleId: lesson.moduleId,
              title: lesson.title,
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

      ApiResponse.success(res, {
        course: {
          ...course,
          modules: sanitizedModules,
          enrollment: {
            isEnrolled,
            status: enrollmentStatus,
            hasContentAccess,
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
      const { title, description, programmeId, publicationStatus } = req.body;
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

      const course = await prisma.course.create({
        data: {
          title,
          description,
          programmeId: programmeId || null,
          instructorId,
          publicationStatus: publicationStatus || PublicationStatus.DRAFT,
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

      ApiResponse.success(res, { course }, 'Course created successfully', 201);
    } catch (err) {
      next(err);
    }
  },

  async updateCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const id = req.params.id as string;
      const user = req.user!;
      const { title, description, programmeId, instructorId, publicationStatus } = req.body;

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

      const updated = await prisma.course.update({
        where: { id },
        data: {
          ...(title !== undefined && { title }),
          ...(description !== undefined && { description }),
          ...(programmeId !== undefined && { programmeId }),
          ...(instructorId !== undefined && user.role === Role.ADMIN && { instructorId }),
          ...(publicationStatus !== undefined && { publicationStatus }),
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

      logger.info('Course updated', { courseId: id, updatedBy: user.id });

      ApiResponse.success(res, { course: updated }, 'Course updated successfully');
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

      await prisma.course.delete({ where: { id } });

      logger.info('Course deleted', { courseId: id, deletedBy: user.id });

      ApiResponse.success(res, { id }, 'Course deleted successfully');
    } catch (err) {
      next(err);
    }
  },
};
