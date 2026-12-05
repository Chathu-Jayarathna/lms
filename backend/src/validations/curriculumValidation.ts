import { z } from 'zod';
import {
  ContentType,
  LessonActivityType,
  LessonCompletionRequirement,
  ModuleCompletionRequirement,
  PublicationStatus,
  ResourceType,
} from '@prisma/client';

const objectivesSchema = z
  .array(z.string().trim().min(2).max(300))
  .max(20);

export const createModuleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Module title must be at least 2 characters long.')
    .max(150, 'Module title cannot exceed 150 characters.'),
  description: z.string().trim().optional(),
  learningObjectives: objectivesSchema.optional(),
  estimatedDurationMinutes: z.coerce.number().int().min(1).max(5000).nullable().optional(),
  completionRequirement: z.nativeEnum(ModuleCompletionRequirement).optional(),
  ordering: z.coerce.number().int().min(1, 'Ordering must be a positive integer.').optional(),
});

export const updateModuleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Module title must be at least 2 characters long.')
    .max(150, 'Module title cannot exceed 150 characters.')
    .optional(),
  description: z.string().trim().optional(),
  learningObjectives: objectivesSchema.optional(),
  estimatedDurationMinutes: z.coerce.number().int().min(1).max(5000).nullable().optional(),
  completionRequirement: z.nativeEnum(ModuleCompletionRequirement).optional(),
  ordering: z.coerce.number().int().min(1, 'Ordering must be a positive integer.').optional(),
  publicationStatus: z.nativeEnum(PublicationStatus).optional(),
});

export const reorderModulesSchema = z.object({
  modules: z
    .array(
      z.object({
        moduleId: z.string().min(1, 'moduleId is required'),
        ordering: z.coerce.number().int().min(1, 'Ordering must be a positive integer'),
      })
    )
    .min(1, 'At least one module must be specified for reordering.'),
});

export const reorderLessonsSchema = z.object({
  lessons: z
    .array(
      z.object({
        lessonId: z.string().min(1, 'lessonId is required'),
        ordering: z.coerce.number().int().min(1, 'Ordering must be a positive integer'),
      })
    )
    .min(1, 'At least one lesson must be specified for reordering.'),
});

export const createLessonSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Lesson title must be at least 2 characters long.')
    .max(200, 'Lesson title cannot exceed 200 characters.'),
  description: z.string().trim().max(2000).nullable().optional(),
  learningObjectives: objectivesSchema.optional(),
  activityType: z.nativeEnum(LessonActivityType).optional(),
  completionRequirement: z.nativeEnum(LessonCompletionRequirement).optional(),
  contentType: z.nativeEnum(ContentType, {
    errorMap: () => ({ message: 'contentType must be one of VIDEO, DOCUMENT, ARTICLE, or LINK.' }),
  }),
  contentRef: z
    .string()
    .trim()
    .min(1, 'contentRef cannot be empty.'),
  ordering: z.coerce.number().int().min(1, 'Ordering must be a positive integer.').optional(),
  durationMinutes: z.coerce.number().int().min(1).max(600).optional(),
  publicationStatus: z.nativeEnum(PublicationStatus).optional().default(PublicationStatus.PUBLISHED),
});

export const updateLessonSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Lesson title must be at least 2 characters long.')
    .max(200, 'Lesson title cannot exceed 200 characters.')
    .optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  learningObjectives: objectivesSchema.optional(),
  activityType: z.nativeEnum(LessonActivityType).optional(),
  completionRequirement: z.nativeEnum(LessonCompletionRequirement).optional(),
  contentType: z.nativeEnum(ContentType).optional(),
  contentRef: z
    .string()
    .trim()
    .min(1, 'contentRef cannot be empty.')
    .optional(),
  ordering: z.coerce.number().int().min(1, 'Ordering must be a positive integer.').optional(),
  durationMinutes: z.coerce.number().int().min(1).max(600).nullable().optional(),
  publicationStatus: z.nativeEnum(PublicationStatus).optional(),
});

export const createLessonResourceSchema = z.object({
  title: z.string().trim().min(2, 'Resource title must be at least 2 characters.').max(150),
  resourceType: z.nativeEnum(ResourceType).default(ResourceType.LINK),
  url: z.string().trim().min(1, 'Resource URL or path is required.').max(2048),
  mimeType: z.string().trim().max(120).optional(),
  fileSizeBytes: z.coerce.number().int().min(0).optional(),
  ordering: z.coerce.number().int().min(1).optional(),
});
