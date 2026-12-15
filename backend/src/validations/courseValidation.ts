import { z } from 'zod';
import {
  CourseApprovalStatus,
  CourseVisibility,
  DifficultyLevel,
  EnrollmentMode,
  PublicationStatus,
} from '@prisma/client';

const objectivesArraySchema = z
  .array(z.string().trim().min(2, 'Each objective must be at least 2 characters.').max(300))
  .max(25);

export const createCourseSchema = z.object({
  code: z.string().trim().min(2).max(50).nullable().optional(),
  examCode: z.string().trim().max(30).nullable().optional(),
  certificationTitle: z.string().trim().max(200).nullable().optional(),
  certificationType: z.string().trim().max(60).nullable().optional(),
  certificationLevel: z.string().trim().max(60).nullable().optional(),
  isMicrosoftAligned: z.boolean().optional(),
  skillsCovered: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  title: z
    .string()
    .trim()
    .min(3, 'Course title must be at least 3 characters long.')
    .max(200, 'Course title cannot exceed 200 characters.'),
  description: z
    .string()
    .trim()
    .min(10, 'Course description must be at least 10 characters long.'),
  category: z.string().trim().max(100).nullable().optional(),
  learningObjectives: objectivesArraySchema.optional(),
  prerequisites: z.string().trim().max(1000).nullable().optional(),
  difficultyLevel: z.nativeEnum(DifficultyLevel).optional(),
  estimatedDurationMinutes: z.coerce.number().int().min(5).max(50000).nullable().optional(),
  visibility: z.nativeEnum(CourseVisibility).optional(),
  enrollmentMode: z.nativeEnum(EnrollmentMode).optional(),
  maxEnrollments: z.coerce.number().int().min(1).max(100000).nullable().optional(),
  enrollmentDeadline: z.string().trim().nullable().optional(),
  programmeId: z.string().uuid('programmeId must be a valid UUID').nullable().optional(),
  instructorId: z.string().uuid('instructorId must be a valid UUID').optional(),
  publicationStatus: z.nativeEnum(PublicationStatus).optional().default(PublicationStatus.DRAFT),
  isDemo: z.boolean().optional(),
  certificateEnabled: z.boolean().optional(),
  certificateRequireCompletion: z.boolean().optional(),
  certificateRequirePassingQuizzes: z.boolean().optional(),
  certificateMinQuizScore: z.coerce.number().int().min(0).max(100).nullable().optional(),
  certificateRequireCompetency: z.boolean().optional(),
  // Preserved in schema so controller rejects direct review/approval status tampering with 403
  approvalStatus: z.unknown().optional(),
  reviewedById: z.unknown().optional(),
  reviewedAt: z.unknown().optional(),
  reviewFeedback: z.unknown().optional(),
});

export const updateCourseSchema = z.object({
  code: z.string().trim().min(2).max(50).nullable().optional(),
  examCode: z.string().trim().max(30).nullable().optional(),
  certificationTitle: z.string().trim().max(200).nullable().optional(),
  certificationType: z.string().trim().max(60).nullable().optional(),
  certificationLevel: z.string().trim().max(60).nullable().optional(),
  isMicrosoftAligned: z.boolean().optional(),
  skillsCovered: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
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
  category: z.string().trim().max(100).nullable().optional(),
  learningObjectives: objectivesArraySchema.optional(),
  prerequisites: z.string().trim().max(1000).nullable().optional(),
  difficultyLevel: z.nativeEnum(DifficultyLevel).optional(),
  estimatedDurationMinutes: z.coerce.number().int().min(5).max(50000).nullable().optional(),
  visibility: z.nativeEnum(CourseVisibility).optional(),
  enrollmentMode: z.nativeEnum(EnrollmentMode).optional(),
  maxEnrollments: z.coerce.number().int().min(1).max(100000).nullable().optional(),
  enrollmentDeadline: z.string().trim().nullable().optional(),
  programmeId: z.string().uuid('programmeId must be a valid UUID').nullable().optional(),
  instructorId: z.string().uuid('instructorId must be a valid UUID').optional(),
  publicationStatus: z.nativeEnum(PublicationStatus).optional(),
  certificateEnabled: z.boolean().optional(),
  certificateRequireCompletion: z.boolean().optional(),
  certificateRequirePassingQuizzes: z.boolean().optional(),
  certificateMinQuizScore: z.coerce.number().int().min(0).max(100).nullable().optional(),
  certificateRequireCompetency: z.boolean().optional(),
  // Preserved in schema so controller rejects direct review/approval status tampering with 403
  approvalStatus: z.unknown().optional(),
  reviewedById: z.unknown().optional(),
  reviewedAt: z.unknown().optional(),
  reviewFeedback: z.unknown().optional(),
});

export const reviewCourseSchema = z
  .object({
    decision: z.enum([
      CourseApprovalStatus.APPROVED,
      CourseApprovalStatus.REJECTED,
      CourseApprovalStatus.CHANGES_REQUESTED,
      'REVISION_REQUIRED',
    ]),
    feedback: z.string().trim().max(2000).optional(),
    comments: z.string().trim().max(2000).optional(),
    publishImmediately: z.boolean().optional().default(false),
  });

export const submitForApprovalSchema = z.object({
  comments: z.string().trim().max(1500).optional(),
});

export const createCourseVersionSchema = z.object({
  summaryNote: z.string().trim().max(500).optional(),
});

export const courseFilterSchema = z.object({
  search: z.string().trim().optional(),
  programmeId: z.string().uuid('Invalid programmeId UUID').optional(),
  instructorId: z.string().uuid('Invalid instructorId UUID').optional(),
  examCode: z.string().trim().max(40).optional(),
  category: z.string().trim().optional(),
  certificationLevel: z.string().trim().optional(),
  certificationType: z.string().trim().optional(),
  microsoftOnly: z.enum(['true', 'false']).optional(),
  approvedOnly: z.enum(['true', 'false']).optional(),
  difficultyLevel: z.nativeEnum(DifficultyLevel).optional(),
  visibility: z.nativeEnum(CourseVisibility).optional(),
  approvalStatus: z.nativeEnum(CourseApprovalStatus).optional(),
  publicationStatus: z.nativeEnum(PublicationStatus).optional(),
  lifecycleStatus: z
    .enum([
      'DRAFT',
      'PENDING_APPROVAL',
      'APPROVED',
      'PUBLISHED',
      'REJECTED',
      'REVISION_REQUIRED',
      'UNPUBLISHED',
      'ARCHIVED',
    ])
    .optional(),
  submittedFrom: z.string().trim().optional(),
  submittedTo: z.string().trim().optional(),
  sortBy: z.enum(['newest', 'examCode', 'title', 'duration']).optional().default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const instructorCoursesFilterSchema = z.object({
  search: z.string().trim().optional(),
  instructorId: z.string().uuid('Invalid instructorId UUID').optional(),
  status: z.nativeEnum(PublicationStatus).optional(),
  approvalStatus: z.nativeEnum(CourseApprovalStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});
