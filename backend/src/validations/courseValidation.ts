import { z } from 'zod';
import { PublicationStatus } from '@prisma/client';

export const createCourseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Course title must be at least 3 characters long.')
    .max(200, 'Course title cannot exceed 200 characters.'),
  description: z
    .string()
    .trim()
    .min(10, 'Course description must be at least 10 characters long.'),
  programmeId: z.string().uuid('programmeId must be a valid UUID').nullable().optional(),
  instructorId: z.string().uuid('instructorId must be a valid UUID').optional(),
  publicationStatus: z.nativeEnum(PublicationStatus).optional().default(PublicationStatus.DRAFT),
});

export const updateCourseSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Course title must be at least 3 characters long.')
    .max(200, 'Course title cannot exceed 200 characters.')
    .optional(),
  description: z
    .string()
    .trim()
    .min(10, 'Course description must be at least 10 characters long.')
    .optional(),
  programmeId: z.string().uuid('programmeId must be a valid UUID').nullable().optional(),
  instructorId: z.string().uuid('instructorId must be a valid UUID').optional(),
  publicationStatus: z.nativeEnum(PublicationStatus).optional(),
});

export const courseFilterSchema = z.object({
  search: z.string().trim().optional(),
  programmeId: z.string().uuid('Invalid programmeId UUID').optional(),
  instructorId: z.string().uuid('Invalid instructorId UUID').optional(),
  publicationStatus: z.nativeEnum(PublicationStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const instructorCoursesFilterSchema = z.object({
  search: z.string().trim().optional(),
  instructorId: z.string().uuid('Invalid instructorId UUID').optional(),
  status: z.nativeEnum(PublicationStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});
