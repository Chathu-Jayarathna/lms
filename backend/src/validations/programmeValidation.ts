import { z } from 'zod';
import { ProgrammeType, ProgrammeStatus } from '@prisma/client';

export const programmeCertificationInputSchema = z.object({
  examCode: z
    .string()
    .trim()
    .min(2, 'Exam code is required (e.g. AZ-900).')
    .max(30, 'Exam code cannot exceed 30 characters.'),
  title: z
    .string()
    .trim()
    .min(3, 'Certification title must be at least 3 characters.')
    .max(180, 'Certification title cannot exceed 180 characters.'),
  certificationType: z
    .enum(['Microsoft technical', 'Microsoft business', 'GitHub'])
    .default('Microsoft technical'),
  level: z.enum(['Fundamentals', 'Role-based', 'Specialty', 'Business']),
  isExpert: z.boolean().optional().default(false),
  hasPrerequisites: z.boolean().optional().default(false),
  isNew: z.boolean().optional().default(false),
  displayOrder: z.coerce.number().int().min(0).optional().default(0),
});

export const createProgrammeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Programme code must be at least 2 characters.')
    .max(50, 'Programme code cannot exceed 50 characters.')
    .regex(/^[A-Za-z0-9_-]+$/, 'Programme code may only contain letters, numbers, hyphens, and underscores.')
    .nullable()
    .optional(),
  title: z
    .string()
    .trim()
    .min(3, 'Programme title must be at least 3 characters long.')
    .max(150, 'Programme title cannot exceed 150 characters.'),
  shortDescription: z
    .string()
    .trim()
    .max(320, 'Short description cannot exceed 320 characters.')
    .nullable()
    .optional(),
  description: z
    .string()
    .trim()
    .min(10, 'Programme description must be at least 10 characters long.'),
  programmeType: z.nativeEnum(ProgrammeType, {
    errorMap: () => ({ message: 'Invalid programme type. Must be ESDP, CORPORATE, GOVERNMENT, or PROFESSIONAL.' }),
  }),
  certificationCategory: z
    .string()
    .trim()
    .max(100, 'Certification category cannot exceed 100 characters.')
    .nullable()
    .optional(),
  certificationLevel: z
    .string()
    .trim()
    .max(60, 'Certification level cannot exceed 60 characters.')
    .nullable()
    .optional(),
  targetRole: z
    .string()
    .trim()
    .max(250, 'Target role cannot exceed 250 characters.')
    .nullable()
    .optional(),
  learningObjectives: z.array(z.string().trim().min(1).max(300)).max(20).optional(),
  skillsCovered: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  prerequisitesSummary: z.string().trim().max(500).nullable().optional(),
  estimatedDurationHours: z.coerce.number().int().min(1).max(2000).nullable().optional(),
  iconName: z.string().trim().max(50).nullable().optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  displayOrder: z.coerce.number().int().min(0).max(10000).optional(),
  status: z.nativeEnum(ProgrammeStatus).optional().default(ProgrammeStatus.ACTIVE),
  organizationId: z.string().uuid('Invalid organization identifier.').nullable().optional(),
  departmentId: z.string().uuid('Invalid department identifier.').nullable().optional(),
  certifications: z.array(programmeCertificationInputSchema).max(60).optional(),
  prerequisiteProgrammeIds: z.array(z.string().uuid('Invalid prerequisite programme identifier.')).max(20).optional(),
});

export const updateProgrammeSchema = createProgrammeSchema.partial();

export const programmeFilterSchema = z.object({
  programmeType: z.nativeEnum(ProgrammeType).optional(),
  status: z.nativeEnum(ProgrammeStatus).optional(),
  departmentId: z.string().uuid('Invalid department identifier.').optional(),
  certificationCategory: z.string().trim().max(100).optional(),
  certificationLevel: z.string().trim().max(60).optional(),
  search: z.string().trim().max(150).optional(),
  sortBy: z.enum(['displayOrder', 'title', 'createdAt', 'updatedAt', 'coursesCount']).optional().default('displayOrder'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(24),
});

export const assignProgrammeCoursesSchema = z.object({
  courseIds: z.array(z.string().uuid('Invalid course identifier.')).max(100),
  mode: z.enum(['REPLACE', 'ADD', 'REMOVE']).optional().default('REPLACE'),
});

export const reorderProgrammesSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().uuid('Invalid programme ID.'),
        displayOrder: z.coerce.number().int().min(0).max(10000),
      })
    )
    .min(1)
    .max(100),
});

export const programmeEnrollmentRequestSchema = z
  .object({
    requestNotes: z
      .string()
      .trim()
      .max(1000, 'Request notes cannot exceed 1000 characters.')
      .optional(),
  })
  .strict();

export const adminProgrammeEnrollmentFilterSchema = z.object({
  status: z.enum(['ALL', 'PENDING', 'APPROVED', 'REJECTED']).optional().default('ALL'),
  programmeId: z.string().uuid('Invalid programme identifier.').optional(),
  search: z.string().trim().max(150).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const adminRejectProgrammeEnrollmentSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .max(1000, 'Rejection reason cannot exceed 1000 characters.')
      .optional(),
  })
  .strict();
