import { Router } from 'express';
import { courseController } from '../controllers/courseController.js';
import { quizController } from '../controllers/quizController.js';
import { dashboardController } from '../controllers/dashboardController.js';
import { analyticsController } from '../controllers/analyticsController.js';
import { trainerWorkspaceController } from '../controllers/trainerWorkspaceController.js';
import { competencyController } from '../controllers/competencyController.js';
import { authenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { Role } from '@prisma/client';
import { instructorCoursesFilterSchema } from '../validations/courseValidation.js';
import { gradeSubmissionSchema } from '../validations/trainerValidation.js';
import { trainerCompetencyEvaluationSchema } from '../validations/competencyValidation.js';
import { analyticsQueryFilterSchema } from '../validations/reportValidation.js';

export const instructorRouter = Router();

// Instructor Dashboard overview with assigned courses and support alerts
instructorRouter.get(
  '/dashboard',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  dashboardController.getInstructorDashboard
);

// Real-time Trainer Analytics (date, course, programme filters + CSV export)
instructorRouter.get(
  '/analytics',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate({ query: analyticsQueryFilterSchema }),
  analyticsController.getTrainerAnalytics
);

// List courses assigned to an instructor (or all/filtered if Admin)
instructorRouter.get(
  '/courses',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate({ query: instructorCoursesFilterSchema }),
  courseController.getInstructorCourses
);

// View student completion percentages and progress for an assigned course
instructorRouter.get(
  '/courses/:courseId/progress',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  dashboardController.getInstructorCourseProgress
);

// View student results for an authorized quiz
instructorRouter.get(
  '/quizzes/:quizId/results',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  quizController.getQuizResultsForInstructor
);

// List assignments across authorized instructor courses
instructorRouter.get(
  '/assignments',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  trainerWorkspaceController.listInstructorAssignments
);

// Review submissions for an authorized assignment
instructorRouter.get(
  '/assignments/:assignmentId/submissions',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  trainerWorkspaceController.listAssignmentSubmissions
);

// Grade assignment submission and send feedback to student
instructorRouter.patch(
  '/submissions/:submissionId/grade',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(gradeSubmissionSchema),
  trainerWorkspaceController.gradeSubmission
);

// Strictly-scoped individual student progress & performance report for an authorized course
instructorRouter.get(
  '/courses/:courseId/students/:studentId/report',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  trainerWorkspaceController.getIndividualStudentReport
);

// Reusable question bank scoped to authorized trainer courses
instructorRouter.get(
  '/question-bank',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  quizController.listQuestionBank
);

// Strictly-scoped student competency inspection and direct trainer evaluation
instructorRouter.get(
  '/courses/:courseId/students/:studentId/competencies',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  competencyController.getCourseStudentCompetencies
);
instructorRouter.post(
  '/courses/:courseId/students/:studentId/competencies',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(trainerCompetencyEvaluationSchema),
  competencyController.evaluateStudentCompetency
);
