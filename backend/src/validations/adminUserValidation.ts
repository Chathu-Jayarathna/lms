import { z } from 'zod';
import { Role, AccountStatus, TrainerApprovalStatus, EnrollmentStatus } from '@prisma/client';
import { passwordValidation } from './authValidation.js';

export const adminUserFilterSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional(),
  role: z.nativeEnum(Role).optional(),
  status: z.nativeEnum(AccountStatus).optional(),
  trainerApprovalStatus: z.nativeEnum(TrainerApprovalStatus).optional(),
  departmentId: z.string().uuid('Invalid department identifier.').optional(),
  organizationId: z.string().uuid('Invalid organization identifier.').optional(),
  cohortId: z.string().uuid('Invalid cohort identifier.').optional(),
  sortBy: z.enum(['createdAt', 'name', 'email', 'role', 'accountStatus']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const adminCreateUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters long.')
    .max(100, 'Name cannot exceed 100 characters.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Please provide a valid email address.')
    .max(255, 'Email cannot exceed 255 characters.'),
  password: passwordValidation,
  role: z.nativeEnum(Role, {
    errorMap: () => ({ message: 'Invalid role. Must be STUDENT, INSTRUCTOR, or ADMIN.' }),
  }),
  accountStatus: z
    .nativeEnum(AccountStatus, {
      errorMap: () => ({ message: 'Invalid account status. Must be ACTIVE, SUSPENDED, or INACTIVE.' }),
    })
    .default(AccountStatus.ACTIVE),
  trainerApprovalStatus: z.nativeEnum(TrainerApprovalStatus).optional(),
  organizationId: z.string().uuid('Invalid organization identifier.').nullable().optional(),
  departmentId: z.string().uuid('Invalid department identifier.').nullable().optional(),
});

export const adminUpdateStatusSchema = z.object({
  status: z.nativeEnum(AccountStatus, {
    errorMap: () => ({ message: 'Invalid status. Must be ACTIVE, SUSPENDED, or INACTIVE.' }),
  }),
  reason: z.string().trim().max(255, 'Reason cannot exceed 255 characters.').optional(),
});

export const adminUpdateRoleSchema = z.object({
  role: z.nativeEnum(Role, {
    errorMap: () => ({ message: 'Invalid role. Must be STUDENT, INSTRUCTOR, or ADMIN.' }),
  }),
});

export const adminTrainerApprovalSchema = z.object({
  status: z.enum([TrainerApprovalStatus.PENDING, TrainerApprovalStatus.APPROVED, TrainerApprovalStatus.REJECTED], {
    errorMap: () => ({ message: 'Trainer approval status must be PENDING, APPROVED, or REJECTED.' }),
  }),
  note: z.string().trim().max(500, 'Approval note cannot exceed 500 characters.').optional(),
});

export const adminAssignDepartmentSchema = z.object({
  departmentId: z.string().uuid('Invalid department identifier.').nullable(),
});

export const adminBulkUserActionSchema = z
  .object({
    userIds: z.array(z.string().uuid('Each user ID must be a valid UUID.')).min(1).max(100),
    action: z.enum([
      'ACTIVATE',
      'SUSPEND',
      'DEACTIVATE',
      'APPROVE_TRAINERS',
      'ASSIGN_DEPARTMENT',
      'ASSIGN_COHORT',
    ]),
    departmentId: z.string().uuid('Invalid department identifier.').nullable().optional(),
    cohortId: z.string().uuid('Invalid cohort identifier.').optional(),
    reason: z.string().trim().max(255).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.action === 'ASSIGN_COHORT' && !val.cohortId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cohortId'],
        message: 'A cohortId is required when assigning users to a cohort.',
      });
    }
    if (val.action === 'ASSIGN_DEPARTMENT' && val.departmentId === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['departmentId'],
        message: 'A departmentId (or null to clear) is required when assigning departments.',
      });
    }
  });

export const adminUpdateEnrollmentStatusSchema = z.object({
  status: z.nativeEnum(EnrollmentStatus, {
    errorMap: () => ({ message: 'Invalid enrollment status. Must be ACTIVE, COMPLETED, or DROPPED.' }),
  }),
  reason: z.string().trim().max(500).optional(),
});

export const adminResetPasswordSchema = z.object({
  newPassword: passwordValidation.optional(),
  reason: z.string().trim().max(255, 'Reason cannot exceed 255 characters.').optional(),
});

export const adminRenameCourseCategorySchema = z.object({
  oldCategory: z.string().trim().min(1, 'Existing category name is required.').max(100),
  newCategory: z.string().trim().max(100).nullable(),
});
