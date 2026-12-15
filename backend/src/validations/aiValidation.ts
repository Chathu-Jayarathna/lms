import { z } from 'zod';

/**
 * Preprocessor that handles empty strings, null, and whitespace in optional UUID parameters
 * to prevent 422 Unprocessable Entity on default UI dropdown values or unset filters.
 */
export const optionalUuid = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? undefined : val),
  z.string().uuid('Must be a valid UUID format.').optional()
);

export const optionalModelName = z.preprocess(
  (val) => (val === '' || val === null || val === undefined ? undefined : val),
  z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[a-zA-Z0-9._:-]+$/, 'Invalid local AI model identifier.')
    .optional()
);

/**
 * Multi-turn Academic Chat Request Validation Schema
 * Accommodates message/question/prompt synonyms and handles optional context IDs gracefully.
 */
export const chatSchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(1, 'Message cannot be empty.')
      .max(4000, 'Message cannot exceed 4000 characters.')
      .optional(),
    question: z
      .string()
      .trim()
      .min(1, 'Question cannot be empty.')
      .max(4000, 'Question cannot exceed 4000 characters.')
      .optional(),
    prompt: z
      .string()
      .trim()
      .min(1, 'Prompt cannot be empty.')
      .max(4000, 'Prompt cannot exceed 4000 characters.')
      .optional(),
    courseId: optionalUuid,
    lessonId: optionalUuid,
    conversationId: optionalUuid,
    model: optionalModelName,
    pageContext: z.string().trim().max(200).optional(),
  })
  .refine((data) => Boolean(data.message || data.question || data.prompt), {
    message: 'A message, question, or prompt must be provided.',
    path: ['message'],
  });

/**
 * Academic Q&A Request Validation Schema
 */
export const academicQASchema = z
  .object({
    question: z
      .string()
      .trim()
      .min(1, 'Question cannot be empty.')
      .max(4000, 'Question cannot exceed 4000 characters.')
      .optional(),
    message: z
      .string()
      .trim()
      .min(1, 'Message cannot be empty.')
      .max(4000, 'Message cannot exceed 4000 characters.')
      .optional(),
    prompt: z
      .string()
      .trim()
      .min(1, 'Prompt cannot be empty.')
      .max(4000, 'Prompt cannot exceed 4000 characters.')
      .optional(),
    courseId: optionalUuid,
    lessonId: optionalUuid,
    conversationId: optionalUuid,
    model: optionalModelName,
    pageContext: z.string().trim().max(200).optional(),
  })
  .refine((data) => Boolean(data.question || data.message || data.prompt), {
    message: 'Question must not be empty.',
    path: ['question'],
  });

/**
 * Concept Explanation Request Validation Schema
 */
export const explainConceptSchema = z.object({
  concept: z
    .string()
    .trim()
    .min(1, 'Concept name must be provided.')
    .max(500, 'Concept cannot exceed 500 characters.'),
  courseId: optionalUuid,
  lessonId: optionalUuid,
  conversationId: optionalUuid,
  model: optionalModelName,
});

/**
 * Content Summarization Request Validation Schema
 */
export const summarizeContentSchema = z
  .object({
    content: z
      .string()
      .trim()
      .min(1, 'Content to summarize cannot be empty.')
      .max(25000, 'Content cannot exceed 25,000 characters.')
      .optional(),
    lessonId: optionalUuid,
    courseId: optionalUuid,
    conversationId: optionalUuid,
    model: optionalModelName,
  })
  .refine((data) => Boolean(data.content || data.lessonId || data.courseId), {
    message: 'Either learning content, a valid lessonId, or a courseId must be provided to summarize.',
    path: ['content'],
  });

/**
 * Practice Quiz Generation Request Validation Schema
 */
export const generatePracticeQuizSchema = z.object({
  topic: z
    .string()
    .trim()
    .min(1, 'Practice topic must be provided.')
    .max(500, 'Topic cannot exceed 500 characters.'),
  count: z.coerce.number().int().min(1, 'Must request at least 1 question.').max(10, 'Maximum 10 questions per request.').default(3),
  courseId: optionalUuid,
  lessonId: optionalUuid,
  model: optionalModelName,
});

export const aiCoachModeEnum = z.enum([
  'STUDY_PLAN',
  'REVISION_QUESTIONS',
  'RECOMMENDATIONS',
  'GAP_ANALYSIS',
  'PERFORMANCE_EXPLANATION',
  'COMPETENCY_GUIDANCE',
]);

export const aiCoachRequestSchema = z.object({
  mode: aiCoachModeEnum,
  prompt: z.string().trim().max(2000, 'Prompt cannot exceed 2000 characters.').optional(),
  courseId: optionalUuid,
  lessonId: optionalUuid,
  conversationId: optionalUuid,
  count: z.coerce.number().int().min(1).max(8).optional().default(3),
  model: optionalModelName,
});

/**
 * Output Validation Schemas (Strict RFC 8259 JSON validation for model responses)
 */
export const practiceQuestionSchema = z.object({
  questionText: z.string().min(5, 'Question text must be at least 5 characters.'),
  options: z.array(z.string().min(1)).min(2, 'Must have at least 2 options.').max(6),
  correctAnswer: z.string().min(1, 'Correct answer must be specified.'),
  explanation: z.string().min(5, 'Explanation must be provided.'),
  isPractice: z.boolean().default(true),
});

export const conceptExplanationSchema = z.object({
  concept: z.string().min(1, 'Concept must be specified.'),
  definition: z.string().min(5, 'Definition must be at least 5 characters.'),
  workplaceExample: z.string().min(5, 'Workplace example must be provided.'),
  practicalExercise: z.string().optional(),
  keyTakeaways: z.array(z.string().min(1)).min(1, 'At least one key takeaway is required.'),
});

export const contentSummarySchema = z.object({
  summary: z.string().min(5, 'Summary must be at least 5 characters.'),
  keyPoints: z.array(z.string().min(1)).min(1, 'At least one key point is required.'),
  recommendedPractice: z.string().min(5, 'Recommended practice must be provided.'),
});
