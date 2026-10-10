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
} from '../validations/aiValidation.js';

export const aiRouter = Router();

// 1. Multi-turn Chat & Academic Q&A (POST /api/ai/chat and POST /api/ai/qa)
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
