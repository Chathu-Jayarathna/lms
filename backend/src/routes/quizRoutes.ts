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
  importQuestionsSchema,
  reorderQuestionsSchema,
  submitQuizSchema,
} from '../validations/quizValidation.js';

export const quizRouter = Router();

// -------------------------------------------------------------
// Student Assessment Player & Attempts
// -------------------------------------------------------------

// Start or resume a quiz attempt (POST /api/quizzes/:quizId/attempts)
quizRouter.post('/:quizId/attempts', authenticateUser, quizController.startQuizAttempt);

// Backward-compatible alias (GET /api/quizzes/:id/take)
quizRouter.get('/:id/take', authenticateUser, quizController.startQuizAttempt);

// Submit quiz answers for auto-grading (POST /api/quizzes/:id/submit)
quizRouter.post(
  '/:id/submit',
  authenticateUser,
  validate(submitQuizSchema),
  quizController.submitQuizAttempt
);

// View past attempts & results for a quiz (GET /api/quizzes/:id/attempts)
quizRouter.get('/:id/attempts', authenticateUser, quizController.getMyQuizAttempts);

// -------------------------------------------------------------
// Instructor / Admin Quiz Authoring & Inspection
// -------------------------------------------------------------

// Inspect attempt details with questions & scores (canonical alias for /api/attempts/:attemptId)
quizRouter.get('/attempts/:attemptId', authenticateUser, quizController.getAttemptById);

// Get quiz details (Safe questions for Student; full answerConfig for Instructor/Admin)
quizRouter.get('/:id', authenticateUser, quizController.getQuizById);

// Publish quiz for student enrollment
quizRouter.post(
  '/:id/publish',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  quizController.publishQuiz
);

// Archive quiz
quizRouter.post(
  '/:id/archive',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  quizController.archiveQuiz
);

// Update quiz metadata
quizRouter.put(
  '/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(updateQuizSchema),
  quizController.updateQuiz
);

quizRouter.patch(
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

// Instructor view results for a quiz
quizRouter.get(
  '/:quizId/results',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  quizController.getQuizResultsForInstructor
);

// -------------------------------------------------------------
// Question Management
// -------------------------------------------------------------

// Instructor release held exam / quiz results to students
quizRouter.post(
  '/:quizId/release-results',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  quizController.releaseQuizResults
);

// Import reusable questions from trainer question bank into quiz
quizRouter.post(
  '/:quizId/questions/import',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(importQuestionsSchema),
  quizController.importQuestionsFromBank
);

// Add question to quiz
quizRouter.post(
  '/:quizId/questions',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(createQuestionSchema),
  quizController.addQuestion
);

// Reorder questions within a quiz
quizRouter.post(
  '/:quizId/questions/reorder',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(reorderQuestionsSchema),
  quizController.reorderQuestions
);

// Update individual question
quizRouter.put(
  '/questions/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(updateQuestionSchema),
  quizController.updateQuestion
);

quizRouter.patch(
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
