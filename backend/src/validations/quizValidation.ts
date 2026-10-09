import { z } from 'zod';
import { QuestionType, PublicationStatus } from '@prisma/client';

export const createQuizSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Quiz title must be at least 3 characters long.')
    .max(200, 'Quiz title cannot exceed 200 characters.'),
  instructions: z.string().trim().optional(),
  timeLimitMinutes: z.coerce.number().int().min(1).max(300).default(30),
  maxAttempts: z.coerce.number().int().min(1).max(20).default(3),
  publicationStatus: z.nativeEnum(PublicationStatus).optional().default(PublicationStatus.DRAFT),
});

export const updateQuizSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Quiz title must be at least 3 characters long.')
    .max(200, 'Quiz title cannot exceed 200 characters.')
    .optional(),
  instructions: z.string().trim().optional(),
  timeLimitMinutes: z.coerce.number().int().min(1).max(300).optional(),
  maxAttempts: z.coerce.number().int().min(1).max(20).optional(),
  publicationStatus: z.nativeEnum(PublicationStatus).optional(),
});

export const createQuestionSchema = z.object({
  questionText: z
    .string()
    .trim()
    .min(3, 'Question text must be at least 3 characters long.'),
  questionType: z.nativeEnum(QuestionType),
  marks: z.coerce.number().int().min(1).max(100).default(10),
  ordering: z.coerce.number().int().min(1).optional(),
  options: z.array(z.string().trim().min(1)).optional().default([]),
  correctAnswers: z
    .array(z.string().trim().min(1))
    .min(1, 'At least one correct answer must be specified.'),
  explanation: z.string().trim().optional(),
});

export const updateQuestionSchema = z.object({
  questionText: z
    .string()
    .trim()
    .min(3, 'Question text must be at least 3 characters long.')
    .optional(),
  questionType: z.nativeEnum(QuestionType).optional(),
  marks: z.coerce.number().int().min(1).max(100).optional(),
  ordering: z.coerce.number().int().min(1).optional(),
  options: z.array(z.string().trim().min(1)).optional(),
  correctAnswers: z.array(z.string().trim().min(1)).optional(),
  explanation: z.string().trim().optional(),
});

export const submitQuizSchema = z.object({
  attemptId: z.string().uuid('attemptId must be a valid UUID').optional(),
  answers: z.array(
    z.object({
      questionId: z.string().uuid('questionId must be a valid UUID'),
      submittedAnswer: z.union([
        z.string(),
        z.array(z.string()),
        z.boolean(),
        z.number(),
      ]),
    })
  ).min(1, 'At least one answer must be submitted.'),
});
