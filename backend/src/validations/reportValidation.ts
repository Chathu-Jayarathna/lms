import { z } from 'zod';
import { EnrollmentStatus, AttemptStatus } from '@prisma/client';

const flexibleDateStringSchema = z
  .string()
  .trim()
  .refine(
    (val) => /^\d{4}-\d{2}-\d{2}$/.test(val) || !isNaN(Date.parse(val)),
    'Date filter must be YYYY-MM-DD or a valid ISO datetime string.'
  );

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const enrollmentReportFilterSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  courseId: z.string().uuid('courseId must be a valid UUID').optional(),
  programmeId: z.string().uuid('programmeId must be a valid UUID').optional(),
  status: z.nativeEnum(EnrollmentStatus).optional(),
  startDate: flexibleDateStringSchema.optional(),
  endDate: flexibleDateStringSchema.optional(),
  format: z.enum(['json', 'csv']).optional(),
});

export const completionReportFilterSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  courseId: z.string().uuid('courseId must be a valid UUID').optional(),
  programmeId: z.string().uuid('programmeId must be a valid UUID').optional(),
  startDate: flexibleDateStringSchema.optional(),
  endDate: flexibleDateStringSchema.optional(),
  format: z.enum(['json', 'csv']).optional(),
});

export const assessmentReportFilterSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  courseId: z.string().uuid('courseId must be a valid UUID').optional(),
  quizId: z.string().uuid('quizId must be a valid UUID').optional(),
  status: z.nativeEnum(AttemptStatus).optional(),
  startDate: flexibleDateStringSchema.optional(),
  endDate: flexibleDateStringSchema.optional(),
  format: z.enum(['json', 'csv']).optional(),
});

export const analyticsQueryFilterSchema = z.object({
  courseId: z.string().uuid('courseId must be a valid UUID').optional(),
  programmeId: z.string().uuid('programmeId must be a valid UUID').optional(),
  startDate: flexibleDateStringSchema.optional(),
  endDate: flexibleDateStringSchema.optional(),
  format: z.enum(['json', 'csv']).optional(),
});

export const instructorCourseProgressQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  status: z.nativeEnum(EnrollmentStatus).optional(),
  search: z.string().trim().optional(),
  supportOnly: z.enum(['true', 'false']).optional(),
});
