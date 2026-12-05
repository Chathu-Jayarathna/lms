import { z } from 'zod';
import { DifficultyLevel, PublicationStatus } from '@prisma/client';

const pathCourseStepSchema = z.object({
  courseId: z.string().uuid('Each courseId must be a valid UUID.'),
  stepOrder: z.coerce.number().int().min(1),
  isRequired: z.boolean().optional().default(true),
});

export const createLearningPathSchema = z.object({
  title: z.string().trim().min(3, 'Learning path title must be at least 3 characters.').max(150),
  description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(2000),
  programmeId: z.string().uuid('Invalid programmeId UUID').nullable().optional(),
  difficultyLevel: z.nativeEnum(DifficultyLevel).optional().default(DifficultyLevel.BEGINNER),
  estimatedHours: z.coerce.number().int().min(1).max(2000).nullable().optional(),
  status: z.nativeEnum(PublicationStatus).optional().default(PublicationStatus.PUBLISHED),
  isDemo: z.boolean().optional(),
  courses: z.array(pathCourseStepSchema).optional(),
});

export const updateLearningPathSchema = createLearningPathSchema.partial();
