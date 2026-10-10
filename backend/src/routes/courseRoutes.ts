import { Router } from 'express';
import { courseController } from '../controllers/courseController.js';
import { curriculumController } from '../controllers/curriculumController.js';
import { enrollmentController } from '../controllers/enrollmentController.js';
import { quizController } from '../controllers/quizController.js';
import { analyticsController } from '../controllers/analyticsController.js';
import { authenticateUser, optionalAuthenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { Role } from '@prisma/client';
import {
  createCourseSchema,
  updateCourseSchema,
  courseFilterSchema,
} from '../validations/courseValidation.js';
import {
  createModuleSchema,
  updateModuleSchema,
  reorderModulesSchema,
  createLessonSchema,
  reorderLessonsSchema,
} from '../validations/curriculumValidation.js';
import { adminEnrollSchema } from '../validations/enrollmentValidation.js';
import { createQuizSchema } from '../validations/quizValidation.js';

export const courseRouter = Router();

// -------------------------------------------------------------
// Course Catalogue & Enrolled Courses
// -------------------------------------------------------------

// List courses with filtering and pagination
courseRouter.get(
  '/',
  optionalAuthenticateUser,
  validate({ query: courseFilterSchema }),
  courseController.getCourses
);

// Student: Get currently enrolled courses with calculated progress
// (Registered before /:id so 'enrolled' is not parsed as an ID)
courseRouter.get(
  '/enrolled/me',
  authenticateUser,
  enrollmentController.getMyEnrolledCourses
);

// Get single course details (with syllabus, modules, and role-aware content access)
courseRouter.get('/:id', optionalAuthenticateUser, courseController.getCourseById);

// Create course (Instructor or Admin)
courseRouter.post(
  '/',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(createCourseSchema),
  courseController.createCourse
);

// Update course (Author Instructor or Admin)
courseRouter.put(
  '/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(updateCourseSchema),
  courseController.updateCourse
);

courseRouter.patch(
  '/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(updateCourseSchema),
  courseController.updateCourse
);

// Publish course (Author Instructor or Admin)
courseRouter.post(
  '/:id/publish',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  courseController.publishCourse
);

// Unpublish course to draft (Author Instructor or Admin)
courseRouter.post(
  '/:id/unpublish',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  courseController.unpublishCourse
);

// Archive course (Author Instructor or Admin)
courseRouter.post(
  '/:id/archive',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  courseController.archiveCourse
);

// Get course enrollments roster (Author Instructor or Admin)
courseRouter.get(
  '/:id/enrollments',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  courseController.getCourseEnrollments
);

// Delete course (Author Instructor or Admin)
courseRouter.delete(
  '/:id',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  courseController.deleteCourse
);

// -------------------------------------------------------------
// Module Management
// -------------------------------------------------------------

// List modules for a course
courseRouter.get('/:courseId/modules', optionalAuthenticateUser, curriculumController.getCourseModules);

// Create module in a course (Author Instructor or Admin)
courseRouter.post(
  '/:courseId/modules',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(createModuleSchema),
  curriculumController.createModule
);

// Update module in a course (Author Instructor or Admin)
courseRouter.put(
  '/:courseId/modules/:moduleId',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(updateModuleSchema),
  curriculumController.updateModule
);

courseRouter.patch(
  '/:courseId/modules/:moduleId',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(updateModuleSchema),
  curriculumController.updateModule
);

// Reorder modules in a course (Author Instructor or Admin)
courseRouter.post(
  '/:courseId/modules/reorder',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(reorderModulesSchema),
  curriculumController.reorderModules
);

// Delete module in a course (Author Instructor or Admin)
courseRouter.delete(
  '/:courseId/modules/:moduleId',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  curriculumController.deleteModule
);

// -------------------------------------------------------------
// Lesson Creation & Reordering under Course & Module
// -------------------------------------------------------------

// Create lesson inside a specific module (Author Instructor or Admin)
courseRouter.post(
  '/:courseId/modules/:moduleId/lessons',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(createLessonSchema),
  curriculumController.createLesson
);

// Reorder lessons inside a specific module (Author Instructor or Admin)
courseRouter.post(
  '/:courseId/modules/:moduleId/lessons/reorder',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(reorderLessonsSchema),
  curriculumController.reorderLessons
);

// -------------------------------------------------------------
// Course Enrollment & Progress Tracking
// -------------------------------------------------------------

// Enroll in a course (Student self-enroll, Admin can enroll on behalf)
courseRouter.post(
  '/:courseId/enroll',
  authenticateUser,
  validate(adminEnrollSchema),
  enrollmentController.enrollInCourse
);

// Get progress for a specific course
courseRouter.get(
  '/:courseId/progress',
  authenticateUser,
  enrollmentController.getCourseProgress
);

// Mark lesson completed by student
courseRouter.post(
  '/:courseId/lessons/:lessonId/complete',
  authenticateUser,
  enrollmentController.markLessonComplete
);

// -------------------------------------------------------------
// Course Quizzes & Course Analytics
// -------------------------------------------------------------

// List quizzes for course (Students get published; Instructor/Admin get all)
courseRouter.get(
  '/:courseId/quizzes',
  authenticateUser,
  quizController.listCourseQuizzes
);

// Create quiz for course (Author Instructor or Admin)
courseRouter.post(
  '/:courseId/quizzes',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(createQuizSchema),
  quizController.createQuiz
);

// Course-level learning analytics (Author Instructor or Admin)
courseRouter.get(
  '/:courseId/analytics',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  analyticsController.getCourseAnalytics
);
