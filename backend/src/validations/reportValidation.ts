import { z } from 'zod';
import { EnrollmentStatus, AttemptStatus } from '@prisma/client';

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
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

export const completionReportFilterSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  courseId: z.string().uuid('courseId must be a valid UUID').optional(),
  programmeId: z.string().uuid('programmeId must be a valid UUID').optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

export const assessmentReportFilterSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  courseId: z.string().uuid('courseId must be a valid UUID').optional(),
  quizId: z.string().uuid('quizId must be a valid UUID').optional(),
  status: z.nativeEnum(AttemptStatus).optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

export const instructorCourseProgressQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  status: z.nativeEnum(EnrollmentStatus).optional(),
  search: z.string().trim().optional(),
  supportOnly: z.enum(['true', 'false']).optional(),
});
