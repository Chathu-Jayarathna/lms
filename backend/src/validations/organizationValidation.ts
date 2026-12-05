import { z } from 'zod';
import {
  CohortMemberStatus,
  CohortStatus,
  CohortType,
  TrainerAssignmentRole,
} from '@prisma/client';

export const updateOrganizationSchema = z.object({
  name: z.string().trim().min(2, 'Organization name must be at least 2 characters.').max(150),
  code: z.string().trim().max(32).nullable().optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  contactEmail: z
    .string()
    .trim()
    .email('Please provide a valid contact email.')
    .nullable()
    .optional()
    .or(z.literal('')),
  contactPhone: z.string().trim().max(40).nullable().optional(),
  website: z.string().trim().max(255).nullable().optional(),
  address: z.string().trim().max(500).nullable().optional(),
  timezone: z.string().trim().min(2).max(64).optional(),
});

export const createDepartmentSchema = z.object({
  name: z.string().trim().min(2, 'Department name must be at least 2 characters.').max(120),
  code: z.string().trim().max(32).nullable().optional(),
  description: z.string().trim().max(500).nullable().optional(),
  headTrainerId: z.string().uuid('Invalid head trainer ID.').nullable().optional(),
  isActive: z.boolean().optional().default(true),
});

export const updateDepartmentSchema = createDepartmentSchema.partial();

export const createCohortSchema = z.object({
  name: z.string().trim().min(2, 'Cohort name must be at least 2 characters.').max(120),
  code: z.string().trim().max(32).nullable().optional(),
  cohortType: z.nativeEnum(CohortType).default(CohortType.COHORT),
  status: z.nativeEnum(CohortStatus).default(CohortStatus.ACTIVE),
  description: z.string().trim().max(1000).nullable().optional(),
  programmeId: z.string().uuid('Invalid programme ID.').nullable().optional(),
  departmentId: z.string().uuid('Invalid department ID.').nullable().optional(),
  leadTrainerId: z.string().uuid('Invalid lead trainer ID.').nullable().optional(),
  startDate: z.string().trim().nullable().optional(),
  endDate: z.string().trim().nullable().optional(),
  maxCapacity: z.coerce.number().int().min(1).max(5000).nullable().optional(),
});

export const updateCohortSchema = createCohortSchema.partial();

export const cohortMembersAssignSchema = z.object({
  userIds: z.array(z.string().uuid('Each userId must be a valid UUID.')).min(1).max(100),
  status: z.nativeEnum(CohortMemberStatus).optional().default(CohortMemberStatus.ACTIVE),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const programmeTrainerAssignSchema = z.object({
  trainerId: z.string().uuid('Invalid trainer user ID.'),
  assignmentRole: z.nativeEnum(TrainerAssignmentRole).default(TrainerAssignmentRole.LEAD_TRAINER),
});
