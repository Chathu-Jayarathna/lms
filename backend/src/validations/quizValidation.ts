import { z } from 'zod';
import { AssessmentType, DifficultyLevel, QuestionType, PublicationStatus } from '@prisma/client';

export const createQuizSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Quiz title must be at least 3 characters long.')
    .max(200, 'Quiz title cannot exceed 200 characters.'),
  instructions: z.string().trim().optional(),
  timeLimitMinutes: z.coerce.number().int().min(1).max(300).default(30),
  maxAttempts: z.coerce.number().int().min(1).max(20).default(3),
  passingPercentage: z.coerce.number().int().min(1).max(100).default(70),
  moduleId: z.string().uuid('moduleId must be a valid UUID').nullable().optional(),
  assessmentType: z.nativeEnum(AssessmentType).optional().default(AssessmentType.TIMED_QUIZ),
  availableFrom: z.string().datetime().nullable().optional(),
  availableUntil: z.string().datetime().nullable().optional(),
  randomizeQuestions: z.boolean().optional().default(false),
  questionDrawCount: z.coerce.number().int().min(1).max(200).nullable().optional(),
  resultsReleased: z.boolean().optional().default(true),
  allowResubmission: z.boolean().optional().default(true),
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
  passingPercentage: z.coerce.number().int().min(1).max(100).optional(),
  moduleId: z.string().uuid('moduleId must be a valid UUID').nullable().optional(),
  assessmentType: z.nativeEnum(AssessmentType).optional(),
  availableFrom: z.string().datetime().nullable().optional(),
  availableUntil: z.string().datetime().nullable().optional(),
  randomizeQuestions: z.boolean().optional(),
  questionDrawCount: z.coerce.number().int().min(1).max(200).nullable().optional(),
  resultsReleased: z.boolean().optional(),
  allowResubmission: z.boolean().optional(),
  publicationStatus: z.nativeEnum(PublicationStatus).optional(),
});

export const createQuestionSchema = z
  .object({
    questionText: z
      .string()
      .trim()
      .min(3, 'Question text must be at least 3 characters long.'),
    questionType: z.nativeEnum(QuestionType),
    marks: z.coerce.number().int().min(1).max(100).default(10),
    ordering: z.coerce.number().int().min(1).optional(),
    category: z.string().trim().max(120).nullable().optional(),
    difficulty: z.nativeEnum(DifficultyLevel).optional().default(DifficultyLevel.INTERMEDIATE),
    isReusable: z.boolean().optional().default(true),
    options: z.array(z.string().trim().min(1)).optional().default([]),
    correctAnswers: z
      .union([
        z.string().trim(),
        z.array(z.string().trim().min(1)),
      ])
      .optional()
      .default([])
      .transform((val) => {
        if (Array.isArray(val)) return val.filter(Boolean);
        return val ? [val] : [];
      }),
    explanation: z.string().trim().optional(),
    allowPartial: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (
      data.questionType !== QuestionType.LONG_ANSWER &&
      data.questionType !== QuestionType.SHORT_ANSWER &&
      data.correctAnswers.length === 0
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['correctAnswers'],
        message: 'At least one correct answer must be specified.',
      });
    }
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
  category: z.string().trim().max(120).nullable().optional(),
  difficulty: z.nativeEnum(DifficultyLevel).optional(),
  isReusable: z.boolean().optional(),
  options: z.array(z.string().trim().min(1)).optional(),
  correctAnswers: z
    .union([
      z.string().trim().min(1),
      z.array(z.string().trim().min(1)).min(1),
    ])
    .optional()
    .transform((val) => (val === undefined ? undefined : Array.isArray(val) ? val : [val])),
  explanation: z.string().trim().optional(),
  allowPartial: z.boolean().optional(),
});

export const importQuestionsSchema = z.object({
  questionIds: z
    .array(z.string().uuid('Each questionId must be a valid UUID'))
    .min(1, 'Select at least one question to import.')
    .max(50),
});

export const reorderQuestionsSchema = z.object({
  questions: z
    .array(
      z.object({
        questionId: z.string().uuid('questionId must be a valid UUID'),
        ordering: z.coerce.number().int().min(1, 'Ordering must be >= 1'),
      })
    )
    .min(1, 'At least one question ordering must be provided.'),
});

const submittedAnswerType = z.union([
  z.string(),
  z.array(z.union([z.string(), z.number()])),
  z.boolean(),
  z.number(),
]);

export const saveAnswersSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid('questionId must be a valid UUID'),
        submittedAnswer: submittedAnswerType,
      })
    )
    .min(1, 'At least one answer must be provided.'),
});

export const submitQuizSchema = z.object({
  attemptId: z.string().uuid('attemptId must be a valid UUID').optional(),
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid('questionId must be a valid UUID'),
        submittedAnswer: submittedAnswerType,
      })
    )
    .min(1, 'At least one answer must be submitted.'),
});

export const submitAttemptSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid('questionId must be a valid UUID'),
        submittedAnswer: submittedAnswerType,
      })
    )
    .optional(),
});

export const gradeAttemptSchema = z.object({
  grades: z
    .array(
      z.object({
        questionId: z.string().uuid('questionId must be a valid UUID'),
        awardedMarks: z.coerce.number().min(0, 'Awarded marks cannot be negative.'),
        feedback: z.string().trim().optional(),
      })
    )
    .min(1, 'At least one question grade must be provided.'),
  overallFeedback: z.string().trim().optional(),
});
