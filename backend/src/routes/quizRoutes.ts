import { Router } from 'express';
import { quizController } from '../controllers/quizController.js';
import { authenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { Role } from '@prisma/client';
import {
  updateQuizSchema,
  createQuestionSchema,
  updateQuestionSchema,
  submitQuizSchema,
} from '../validations/quizValidation.js';

export const quizRouter = Router();

// -------------------------------------------------------------
// Student Assessment Player & Submission
// -------------------------------------------------------------

// Start or resume a quiz attempt (Answer ground truth is stripped)
quizRouter.get('/:id/take', authenticateUser, quizController.startQuizAttempt);

// Submit quiz answers for auto-grading
quizRouter.post(
  '/:id/submit',
  authenticateUser,
  validate(submitQuizSchema),
  quizController.submitQuizAttempt
);

// View past attempts & results for a quiz
quizRouter.get('/:id/attempts', authenticateUser, quizController.getMyQuizAttempts);

// -------------------------------------------------------------
// Instructor / Admin Quiz Authoring & Inspection
// -------------------------------------------------------------

// Get full quiz definition with answerConfig for instructor
quizRouter.get(
  '/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  quizController.getQuizForInstructor
);

// Update quiz metadata
quizRouter.put(
  '/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(updateQuizSchema),
  quizController.updateQuiz
);

// Delete quiz
quizRouter.delete(
  '/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  quizController.deleteQuiz
);

// -------------------------------------------------------------
// Question Management
// -------------------------------------------------------------

// Add question to quiz
quizRouter.post(
  '/:quizId/questions',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(createQuestionSchema),
  quizController.addQuestion
);

// Update individual question
quizRouter.put(
  '/questions/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(updateQuestionSchema),
  quizController.updateQuestion
);

// Delete individual question
quizRouter.delete(
  '/questions/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  quizController.deleteQuestion
);
