import { Router } from 'express';
import { aiController } from '../controllers/aiController.js';
import { authenticateUser } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import {
  academicQASchema,
  explainConceptSchema,
  summarizeContentSchema,
  generatePracticeQuizSchema,
} from '../validations/aiValidation.js';

export const aiRouter = Router();

// 1. Academic Question Answering (FR-05.1)
aiRouter.post(
  '/qa',
  authenticateUser,
  validate(academicQASchema),
  (req, res, next) => aiController.answerAcademicQuestion(req, res, next)
);

// 2. Concept Explanation (FR-05.2)
aiRouter.post(
  '/explain',
  authenticateUser,
  validate(explainConceptSchema),
  (req, res, next) => aiController.explainConcept(req, res, next)
);

// 3. Content Summarization (FR-05.3)
aiRouter.post(
  '/summarize',
  authenticateUser,
  validate(summarizeContentSchema),
  (req, res, next) => aiController.summarizeContent(req, res, next)
);

// 4. Practice Quiz Generation (FR-05.4)
aiRouter.post(
  '/generate-quiz',
  authenticateUser,
  validate(generatePracticeQuizSchema),
  (req, res, next) => aiController.generatePracticeQuiz(req, res, next)
);

// 5. Interaction History (FR-05.6)
aiRouter.get('/conversations', authenticateUser, (req, res, next) =>
  aiController.getConversations(req, res, next)
);

aiRouter.get('/conversations/:id', authenticateUser, (req, res, next) =>
  aiController.getConversationById(req, res, next)
);

aiRouter.delete('/conversations/:id', authenticateUser, (req, res, next) =>
  aiController.deleteConversation(req, res, next)
);
