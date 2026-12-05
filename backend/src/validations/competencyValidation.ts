import { z } from 'zod';
import { CompetencyStatus } from '@prisma/client';

export const createCompetencySchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Competency code must be at least 2 characters')
    .max(32, 'Competency code must be at most 32 characters')
    .regex(/^[A-Z0-9_-]+$/i, 'Competency code may contain letters, numbers, hyphens, and underscores'),
  name: z.string().trim().min(2, 'Competency name is required').max(120),
  description: z.string().trim().min(10, 'Competency description must be at least 10 characters').max(2000),
  learningOutcomes: z.array(z.string().trim().min(2)).min(1, 'At least one learning outcome is required'),
  observableBehaviors: z.array(z.string().trim().min(2)).min(1, 'At least one observable behavior is required'),
  assessmentCriteria: z.string().trim().min(5, 'Assessment criteria is required').max(2000),
  performanceLevels: z
    .record(z.string(), z.string())
    .optional(),
  evidenceRequirements: z.string().trim().min(5, 'Evidence requirements are required').max(2000),
  isActive: z.boolean().optional(),
});

export const updateCompetencySchema = createCompetencySchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: 'At least one field must be supplied for update.' }
);

export const createCompetencyMappingSchema = z
  .object({
    competencyId: z.string().uuid('Valid competencyId is required'),
    programmeId: z.string().uuid().optional(),
    courseId: z.string().uuid().optional(),
    moduleId: z.string().uuid().optional(),
    lessonId: z.string().uuid().optional(),
    assignmentId: z.string().uuid().optional(),
    quizId: z.string().uuid().optional(),
    rubricId: z.string().uuid().optional(),
    rubricCriterionId: z.string().uuid().optional(),
    targetWeight: z.number().int().min(1).max(10).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .refine(
    (data) =>
      Boolean(
        data.programmeId ||
          data.courseId ||
          data.moduleId ||
          data.lessonId ||
          data.assignmentId ||
          data.quizId ||
          data.rubricId ||
          data.rubricCriterionId
      ),
    {
      message:
        'Mapping must target at least one entity (programmeId, courseId, moduleId, lessonId, assignmentId, quizId, rubricId, or rubricCriterionId).',
    }
  );

export const submitStudentEvidenceSchema = z.object({
  title: z.string().trim().min(3, 'Evidence title must be at least 3 characters').max(200),
  courseId: z.string().uuid().optional(),
  artifactUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .or(z.literal('')),
  reflection: z.string().trim().min(10, 'Reflection / evidence notes must be at least 10 characters').max(2000),
});

export const trainerCompetencyEvaluationSchema = z.object({
  competencyId: z.string().uuid('Valid competencyId is required'),
  scorePercentage: z.number().min(0).max(100).optional(),
  achievedStatus: z.nativeEnum(CompetencyStatus).optional(),
  rubricLevel: z.string().trim().max(100).optional(),
  title: z.string().trim().min(3).max(200).optional(),
  feedback: z.string().trim().min(5, 'Development feedback must be at least 5 characters').max(2000),
  sourceEvidenceId: z.string().uuid().optional(),
});
