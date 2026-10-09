import { z } from 'zod';
import { ProgrammeType, ProgrammeStatus } from '@prisma/client';

export const createProgrammeSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Programme title must be at least 3 characters long.')
    .max(150, 'Programme title cannot exceed 150 characters.'),
  description: z
    .string()
    .trim()
    .min(10, 'Programme description must be at least 10 characters long.'),
  programmeType: z.nativeEnum(ProgrammeType, {
    errorMap: () => ({ message: 'Invalid programme type. Must be ESDP, CORPORATE, GOVERNMENT, or PROFESSIONAL.' }),
  }),
  status: z.nativeEnum(ProgrammeStatus).optional().default(ProgrammeStatus.ACTIVE),
});

export const updateProgrammeSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Programme title must be at least 3 characters long.')
    .max(150, 'Programme title cannot exceed 150 characters.')
    .optional(),
  description: z
    .string()
    .trim()
    .min(10, 'Programme description must be at least 10 characters long.')
    .optional(),
  programmeType: z.nativeEnum(ProgrammeType).optional(),
  status: z.nativeEnum(ProgrammeStatus).optional(),
});

export const programmeFilterSchema = z.object({
  programmeType: z.nativeEnum(ProgrammeType).optional(),
  status: z.nativeEnum(ProgrammeStatus).optional(),
  search: z.string().trim().optional(),
});
