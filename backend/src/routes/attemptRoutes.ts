import { Router } from 'express';
import { quizController } from '../controllers/quizController.js';
import { authenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { Role } from '@prisma/client';
import {
  saveAnswersSchema,
  submitAttemptSchema,
  gradeAttemptSchema,
} from '../validations/quizValidation.js';

export const attemptRouter = Router();

// Save in-progress draft answers before final submission
attemptRouter.put(
  '/:attemptId/answers',
  authenticateUser,
  validate(saveAnswersSchema),
  quizController.saveDraftAnswers
);

// Submit quiz attempt for automatic grading
attemptRouter.post(
  '/:attemptId/submit',
  authenticateUser,
  validate(submitAttemptSchema),
  quizController.submitQuizAttempt
);

// View specific attempt details with scores
attemptRouter.get(
  '/:attemptId',
  authenticateUser,
  quizController.getAttemptById
);

// Instructor / Admin manual grading and feedback review
attemptRouter.patch(
  '/:attemptId/grade',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(gradeAttemptSchema),
  quizController.gradeAttemptManual
);
