import { Router } from 'express';
import { aiController } from '../controllers/aiController.js';
import { authenticateUser } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { aiRateLimiter } from '../middlewares/rateLimiter.js';
import {
  chatSchema,
  academicQASchema,
  explainConceptSchema,
  summarizeContentSchema,
  generatePracticeQuizSchema,
  aiCoachRequestSchema,
} from '../validations/aiValidation.js';

export const aiRouter = Router();

// 0. AI Service Operational & Provider Configuration Health Status (GET /api/v1/ai/status)
aiRouter.get('/status', (req, res) => aiController.getStatus(req, res));

// 0b. Optional Local Model Warmup (POST /api/v1/ai/warmup)
aiRouter.post('/warmup', authenticateUser, aiRateLimiter, (req, res, next) =>
  aiController.warmup(req, res, next)
);

// 1. Multi-turn Chat, Streaming SSE Chat & Academic Q&A
aiRouter.post(
  '/chat/stream',
  authenticateUser,
  aiRateLimiter,
  validate(chatSchema),
  (req, res, next) => aiController.streamChat(req, res, next)
);

aiRouter.post(
  '/chat',
  authenticateUser,
  aiRateLimiter,
  validate(chatSchema),
  (req, res, next) => aiController.chat(req, res, next)
);

aiRouter.post(
  '/qa',
  authenticateUser,
  aiRateLimiter,
  validate(academicQASchema),
  (req, res, next) => aiController.answerAcademicQuestion(req, res, next)
);

// 2. Concept Explanation (POST /api/ai/explain)
aiRouter.post(
  '/explain',
  authenticateUser,
  aiRateLimiter,
  validate(explainConceptSchema),
  (req, res, next) => aiController.explainConcept(req, res, next)
);

// 3. Content Summarization (POST /api/ai/summarize)
aiRouter.post(
  '/summarize',
  authenticateUser,
  aiRateLimiter,
  validate(summarizeContentSchema),
  (req, res, next) => aiController.summarizeContent(req, res, next)
);

// 4. Practice Quiz Generation (POST /api/ai/generate-quiz)
aiRouter.post(
  '/generate-quiz',
  authenticateUser,
  aiRateLimiter,
  validate(generatePracticeQuizSchema),
  (req, res, next) => aiController.generatePracticeQuiz(req, res, next)
);

// 4b. Guided Learning Intelligence Coach (Study Plan, Revision, Gaps, Performance, Competencies)
aiRouter.post(
  '/coach',
  authenticateUser,
  aiRateLimiter,
  validate(aiCoachRequestSchema),
  (req, res, next) => aiController.coach(req, res, next)
);

aiRouter.post('/study-plan', authenticateUser, aiRateLimiter, (req, res, next) => {
  req.body = { ...(req.body || {}), mode: 'STUDY_PLAN' };
  const parsed = aiCoachRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    next(parsed.error);
    return;
  }
  req.body = parsed.data;
  void aiController.coach(req, res, next);
});

aiRouter.post('/revision-questions', authenticateUser, aiRateLimiter, (req, res, next) => {
  req.body = { ...(req.body || {}), mode: 'REVISION_QUESTIONS' };
  const parsed = aiCoachRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    next(parsed.error);
    return;
  }
  req.body = parsed.data;
  void aiController.coach(req, res, next);
});

// 5. Interaction History (GET & DELETE /api/ai/conversations)
aiRouter.get('/conversations', authenticateUser, aiRateLimiter, (req, res, next) =>
  aiController.getConversations(req, res, next)
);

aiRouter.get('/conversations/:id', authenticateUser, aiRateLimiter, (req, res, next) =>
  aiController.getConversationById(req, res, next)
);

aiRouter.delete('/conversations/:id', authenticateUser, aiRateLimiter, (req, res, next) =>
  aiController.deleteConversation(req, res, next)
);
