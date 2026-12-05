import { z } from 'zod';
import { LearningGoalStatus, LearningGoalType } from '@prisma/client';

export const createLearningGoalSchema = z.object({
  title: z.string().trim().min(3, 'Goal title must be at least 3 characters').max(140),
  description: z.string().trim().max(500).optional(),
  goalType: z.nativeEnum(LearningGoalType).optional().default(LearningGoalType.CUSTOM),
  targetCourseId: z.string().uuid().optional().nullable(),
  targetCompetencyId: z.string().uuid().optional().nullable(),
  targetValue: z.number().int().min(1).max(1000).optional().default(100),
  targetDate: z.string().datetime().optional().nullable(),
});

export const updateLearningGoalSchema = z
  .object({
    title: z.string().trim().min(3).max(140).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    targetValue: z.number().int().min(1).max(1000).optional(),
    targetDate: z.string().datetime().nullable().optional(),
    status: z.nativeEnum(LearningGoalStatus).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update a learning goal.',
  });

export const dismissRecommendationSchema = z.object({
  recommendationKey: z.string().trim().min(3, 'recommendationKey is required').max(120),
  recommendationType: z.string().trim().min(2, 'recommendationType is required').max(60),
  reasonNote: z.string().trim().max(300).optional(),
});

export const coursePrerequisiteInputSchema = z.object({
  prerequisiteCourseId: z.string().uuid('Valid prerequisiteCourseId is required'),
  isMandatory: z.boolean().optional().default(true),
});
