import { Request, Response, NextFunction } from 'express';
import { LearningGoalStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/apiError.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { assertCourseManager } from '../utils/trainerAuth.js';
import { recommendationService } from '../services/recommendationService.js';

export const recommendationController = {
  // -----------------------------------------------------------
  // 1. Personalized Learning Path & Recommendations Dashboard
  // -----------------------------------------------------------

  async getRecommendations(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentId = req.user!.id;
      const includeDismissed = req.query.includeDismissed === 'true';

      const data = await recommendationService.getStudentPersonalizationDashboard(studentId, {
        includeDismissed,
      });

      ApiResponse.success(
        res,
        data,
        'Personalized learning paths, knowledge gaps, and recommendations computed successfully'
      );
    } catch (err) {
      next(err);
    }
  },

  async getAiStudyBrief(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentId = req.user!.id;
      const brief = await recommendationService.generateValidatedAiStudyBrief(studentId);
      ApiResponse.success(res, { brief }, 'Study coaching brief generated');
    } catch (err) {
      next(err);
    }
  },

  async dismissRecommendation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentId = req.user!.id;
      const { recommendationKey, recommendationType, reasonNote } = req.body;

      const dismissal = await prisma.recommendationDismissal.upsert({
        where: {
          studentId_recommendationKey: {
            studentId,
            recommendationKey,
          },
        },
        create: {
          studentId,
          recommendationKey,
          recommendationType,
          reasonNote: reasonNote ?? null,
        },
        update: {
          recommendationType,
          reasonNote: reasonNote ?? null,
          dismissedAt: new Date(),
        },
      });

      ApiResponse.success(res, { dismissal }, 'Recommendation dismissed');
    } catch (err) {
      next(err);
    }
  },

  async restoreRecommendation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentId = req.user!.id;
      const recommendationKey = decodeURIComponent(req.params.recommendationKey as string);

      const existing = await prisma.recommendationDismissal.findUnique({
        where: {
          studentId_recommendationKey: {
            studentId,
            recommendationKey,
          },
        },
      });
      if (!existing) {
        throw ApiError.notFound('Dismissed recommendation record not found.');
      }

      await prisma.recommendationDismissal.delete({
        where: { id: existing.id },
      });

      ApiResponse.success(res, { recommendationKey }, 'Recommendation restored');
    } catch (err) {
      next(err);
    }
  },

  // -----------------------------------------------------------
  // 2. Learning Goals & Live Progress Tracking
  // -----------------------------------------------------------

  async listLearningGoals(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentId = req.user!.id;
      const goals = await recommendationService.computeStudentLearningGoals(studentId);
      ApiResponse.success(res, { goals }, 'Learning goals retrieved');
    } catch (err) {
      next(err);
    }
  },

  async createLearningGoal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentId = req.user!.id;
      const {
        title,
        description,
        goalType,
        targetCourseId,
        targetCompetencyId,
        targetValue,
        targetDate,
      } = req.body;

      if (targetCourseId) {
        const course = await prisma.course.findUnique({
          where: { id: targetCourseId },
          select: { id: true },
        });
        if (!course) throw ApiError.notFound(`Target course ${targetCourseId} not found.`);
      }

      if (targetCompetencyId) {
        const comp = await prisma.competency.findUnique({
          where: { id: targetCompetencyId },
          select: { id: true },
        });
        if (!comp) throw ApiError.notFound(`Target competency ${targetCompetencyId} not found.`);
      }

      const goal = await prisma.learningGoal.create({
        data: {
          studentId,
          title,
          description: description ?? null,
          goalType,
          targetCourseId: targetCourseId ?? null,
          targetCompetencyId: targetCompetencyId ?? null,
          targetValue: targetValue ?? 100,
          targetDate: targetDate ? new Date(targetDate) : null,
          status: LearningGoalStatus.ACTIVE,
        },
      });

      const goals = await recommendationService.computeStudentLearningGoals(studentId);
      const enrichedGoal = goals.find((g) => g.id === goal.id) ?? goal;

      ApiResponse.created(res, { goal: enrichedGoal }, 'Learning goal created successfully');
    } catch (err) {
      next(err);
    }
  },

  async updateLearningGoal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentId = req.user!.id;
      const goalId = req.params.goalId as string;

      const existing = await prisma.learningGoal.findUnique({ where: { id: goalId } });
      if (!existing) {
        throw ApiError.notFound(`Learning goal ${goalId} not found.`);
      }
      if (existing.studentId !== studentId) {
        throw ApiError.forbidden('You can only modify your own learning goals.');
      }

      const { title, description, targetValue, targetDate, status } = req.body;

      await prisma.learningGoal.update({
        where: { id: goalId },
        data: {
          ...(title !== undefined ? { title } : {}),
          ...(description !== undefined ? { description } : {}),
          ...(targetValue !== undefined ? { targetValue } : {}),
          ...(targetDate !== undefined
            ? { targetDate: targetDate ? new Date(targetDate) : null }
            : {}),
          ...(status !== undefined
            ? {
                status,
                completedAt: status === LearningGoalStatus.COMPLETED ? new Date() : null,
              }
            : {}),
        },
      });

      const goals = await recommendationService.computeStudentLearningGoals(studentId);
      const enrichedGoal = goals.find((g) => g.id === goalId);
      ApiResponse.success(res, { goal: enrichedGoal ?? existing }, 'Learning goal updated');
    } catch (err) {
      next(err);
    }
  },

  async deleteLearningGoal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const studentId = req.user!.id;
      const goalId = req.params.goalId as string;

      const existing = await prisma.learningGoal.findUnique({ where: { id: goalId } });
      if (!existing) {
        throw ApiError.notFound(`Learning goal ${goalId} not found.`);
      }
      if (existing.studentId !== studentId) {
        throw ApiError.forbidden('You can only delete your own learning goals.');
      }

      await prisma.learningGoal.delete({ where: { id: goalId } });
      ApiResponse.success(res, null, 'Learning goal deleted');
    } catch (err) {
      next(err);
    }
  },

  // -----------------------------------------------------------
  // 3. Structured Course Prerequisites (Trainer / Admin)
  // -----------------------------------------------------------

  async listCoursePrerequisites(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const courseId = req.params.courseId as string;
      const prerequisites = await prisma.coursePrerequisite.findMany({
        where: { courseId },
        include: {
          prerequisiteCourse: {
            select: {
              id: true,
              title: true,
              difficultyLevel: true,
              publicationStatus: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      });

      ApiResponse.success(res, { prerequisites }, 'Course prerequisites retrieved');
    } catch (err) {
      next(err);
    }
  },

  async addCoursePrerequisite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const courseId = req.params.courseId as string;
      const { prerequisiteCourseId, isMandatory } = req.body;

      await assertCourseManager(courseId, user);

      if (courseId === prerequisiteCourseId) {
        throw ApiError.badRequest(
          'A course cannot require itself as a prerequisite.',
          'SELF_PREREQUISITE_INVALID'
        );
      }

      const prereqCourse = await prisma.course.findUnique({
        where: { id: prerequisiteCourseId },
        select: { id: true, title: true },
      });
      if (!prereqCourse) {
        throw ApiError.notFound(`Prerequisite course ${prerequisiteCourseId} not found.`);
      }

      // Guard against direct circular dependency
      const reverseLink = await prisma.coursePrerequisite.findUnique({
        where: {
          courseId_prerequisiteCourseId: {
            courseId: prerequisiteCourseId,
            prerequisiteCourseId: courseId,
          },
        },
      });
      if (reverseLink) {
        throw ApiError.badRequest(
          `Adding "${prereqCourse.title}" would create a circular prerequisite cycle.`,
          'CIRCULAR_PREREQUISITE'
        );
      }

      const link = await prisma.coursePrerequisite.upsert({
        where: {
          courseId_prerequisiteCourseId: {
            courseId,
            prerequisiteCourseId,
          },
        },
        create: {
          courseId,
          prerequisiteCourseId,
          isMandatory: isMandatory ?? true,
        },
        update: {
          isMandatory: isMandatory ?? true,
        },
        include: {
          prerequisiteCourse: {
            select: { id: true, title: true, difficultyLevel: true, publicationStatus: true },
          },
        },
      });

      ApiResponse.created(res, { prerequisite: link }, 'Course prerequisite configured');
    } catch (err) {
      next(err);
    }
  },

  async removeCoursePrerequisite(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = req.user!;
      const courseId = req.params.courseId as string;
      const prerequisiteCourseId = req.params.prerequisiteCourseId as string;

      await assertCourseManager(courseId, user);

      const existing = await prisma.coursePrerequisite.findUnique({
        where: {
          courseId_prerequisiteCourseId: {
            courseId,
            prerequisiteCourseId,
          },
        },
      });
      if (!existing) {
        throw ApiError.notFound('Prerequisite link not found for this course.');
      }

      await prisma.coursePrerequisite.delete({ where: { id: existing.id } });
      ApiResponse.success(res, null, 'Course prerequisite removed');
    } catch (err) {
      next(err);
    }
  },
};
