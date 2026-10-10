import { Router } from 'express';
import { courseController } from '../controllers/courseController.js';
import { quizController } from '../controllers/quizController.js';
import { authenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { Role } from '@prisma/client';
import { instructorCoursesFilterSchema } from '../validations/courseValidation.js';

export const instructorRouter = Router();

// List courses assigned to an instructor (or all/filtered if Admin)
instructorRouter.get(
  '/courses',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate({ query: instructorCoursesFilterSchema }),
  courseController.getInstructorCourses
);

// View student results for an authorized quiz
instructorRouter.get(
  '/quizzes/:quizId/results',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  quizController.getQuizResultsForInstructor
);

