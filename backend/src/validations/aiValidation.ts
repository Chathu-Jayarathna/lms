import { z } from 'zod';

export const academicQASchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, 'Question must be at least 3 characters long.')
    .max(1000, 'Question cannot exceed 1000 characters.'),
  courseId: z.string().uuid('Invalid courseId UUID').optional(),
  lessonId: z.string().uuid('Invalid lessonId UUID').optional(),
  conversationId: z.string().uuid('Invalid conversationId UUID').optional(),
});

export const chatSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(3, 'Message must be at least 3 characters long.')
      .max(1000, 'Message cannot exceed 1000 characters.')
      .optional(),
    question: z
      .string()
      .trim()
      .min(3, 'Question must be at least 3 characters long.')
      .max(1000, 'Question cannot exceed 1000 characters.')
      .optional(),
    courseId: z.string().uuid('Invalid courseId UUID').optional(),
    lessonId: z.string().uuid('Invalid lessonId UUID').optional(),
    conversationId: z.string().uuid('Invalid conversationId UUID').optional(),
  })
  .refine((data) => Boolean(data.message || data.question), {
    message: 'Either message or question must be provided (min 3 characters).',
    path: ['message'],
  });

export const explainConceptSchema = z.object({
  concept: z
    .string()
    .trim()
    .min(2, 'Concept must be at least 2 characters long.')
    .max(300, 'Concept cannot exceed 300 characters.'),
  courseId: z.string().uuid('Invalid courseId UUID').optional(),
  conversationId: z.string().uuid('Invalid conversationId UUID').optional(),
});

export const summarizeContentSchema = z.object({
  content: z
    .string()
    .trim()
    .min(10, 'Content to summarize must be at least 10 characters long.')
    .max(10000, 'Content cannot exceed 10000 characters.')
    .optional(),
  lessonId: z.string().uuid('Invalid lessonId UUID').optional(),
  conversationId: z.string().uuid('Invalid conversationId UUID').optional(),
});

export const generatePracticeQuizSchema = z.object({
  topic: z
    .string()
    .trim()
    .min(3, 'Topic must be at least 3 characters long.')
    .max(300, 'Topic cannot exceed 300 characters.'),
  count: z.coerce.number().int().min(1).max(10).default(3),
  courseId: z.string().uuid('Invalid courseId UUID').optional(),
});

export const practiceQuestionSchema = z.object({
  questionText: z.string().min(5, 'Question text must be at least 5 characters.'),
  options: z.array(z.string().min(1)).min(2, 'Must have at least 2 options.').max(6),
  correctAnswer: z.string().min(1, 'Correct answer must be specified.'),
  explanation: z.string().min(5, 'Explanation must be provided.'),
  isPractice: z.boolean().default(true),
});

