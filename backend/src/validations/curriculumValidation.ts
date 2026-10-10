import { z } from 'zod';
import { ContentType, PublicationStatus } from '@prisma/client';

export const createModuleSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Module title must be at least 2 characters long.')
    .max(150, 'Module title cannot exceed 150 characters.'),
  description: z.string().trim().optional(),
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
  contentType: z.nativeEnum(ContentType, {
    errorMap: () => ({ message: 'contentType must be one of VIDEO, DOCUMENT, ARTICLE, or LINK.' }),
  }),
  contentRef: z
    .string()
    .trim()
    .min(1, 'contentRef cannot be empty.'),
  ordering: z.coerce.number().int().min(1, 'Ordering must be a positive integer.').optional(),
  publicationStatus: z.nativeEnum(PublicationStatus).optional().default(PublicationStatus.PUBLISHED),
});

export const updateLessonSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Lesson title must be at least 2 characters long.')
    .max(200, 'Lesson title cannot exceed 200 characters.')
    .optional(),
  contentType: z.nativeEnum(ContentType).optional(),
  contentRef: z
    .string()
    .trim()
    .min(1, 'contentRef cannot be empty.')
    .optional(),
  ordering: z.coerce.number().int().min(1, 'Ordering must be a positive integer.').optional(),
  publicationStatus: z.nativeEnum(PublicationStatus).optional(),
});
