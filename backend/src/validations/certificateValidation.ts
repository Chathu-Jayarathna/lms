import { z } from 'zod';
import { CertificateStatus, CertificateTargetType } from '@prisma/client';

export const issueCertificateSchema = z
  .object({
    studentId: z.string().uuid('studentId must be a valid UUID'),
    targetType: z.nativeEnum(CertificateTargetType).default(CertificateTargetType.COURSE),
    courseId: z.string().uuid('courseId must be a valid UUID').optional(),
    programmeId: z.string().uuid('programmeId must be a valid UUID').optional(),
  })
  .superRefine((val, ctx) => {
    if (val.targetType === CertificateTargetType.COURSE && !val.courseId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['courseId'],
        message: 'courseId is required when issuing a COURSE certificate.',
      });
    }
    if (val.targetType === CertificateTargetType.PROGRAMME && !val.programmeId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['programmeId'],
        message: 'programmeId is required when issuing a PROGRAMME certificate.',
      });
    }
  });

export const revokeCertificateSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Revocation reason must be at least 5 characters.')
    .max(500, 'Revocation reason cannot exceed 500 characters.'),
});

export const certificateListFilterSchema = z.object({
  status: z.nativeEnum(CertificateStatus).optional(),
  targetType: z.nativeEnum(CertificateTargetType).optional(),
  courseId: z.string().uuid('Invalid courseId UUID').optional(),
  programmeId: z.string().uuid('Invalid programmeId UUID').optional(),
  search: z.string().trim().max(120).optional(),
});
