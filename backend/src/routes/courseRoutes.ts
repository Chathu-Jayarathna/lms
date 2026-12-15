import { Router } from 'express';
import { courseController } from '../controllers/courseController.js';
import { curriculumController } from '../controllers/curriculumController.js';
import { enrollmentController } from '../controllers/enrollmentController.js';
import { quizController } from '../controllers/quizController.js';
import { analyticsController } from '../controllers/analyticsController.js';
import { trainerWorkspaceController } from '../controllers/trainerWorkspaceController.js';
import { recommendationController } from '../controllers/recommendationController.js';
import { authenticateUser, optionalAuthenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { Role } from '@prisma/client';
import {
  createCourseSchema,
  updateCourseSchema,
  courseFilterSchema,
  reviewCourseSchema,
  submitForApprovalSchema,
  createCourseVersionSchema,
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
import {
  createRubricSchema,
  createAssignmentSchema,
  updateAssignmentSchema,
  submitAssignmentSchema,
  createDiscussionPostSchema,
  moderateDiscussionSchema,
  createTrainingSessionSchema,
  markAttendanceSchema,
} from '../validations/trainerValidation.js';
import { coursePrerequisiteInputSchema } from '../validations/recommendationValidation.js';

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

// List distinct course categories (registered before /:id)
courseRouter.get('/categories', optionalAuthenticateUser, courseController.listCourseCategories);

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

// Publish course (Administrator only; controller returns specific COURSE_APPROVAL_REQUIRED for non-admin)
courseRouter.post(
  '/:id/publish',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  courseController.publishCourse
);

// Unpublish course to draft/unpublished state (Administrator only)
courseRouter.post(
  '/:id/unpublish',
  authenticateUser,
  requireRole(Role.ADMIN),
  courseController.unpublishCourse
);

// Archive course (Administrator only)
courseRouter.post(
  '/:id/archive',
  authenticateUser,
  requireRole(Role.ADMIN),
  courseController.archiveCourse
);

// Submit or resubmit course for Administrator review & approval (Author Instructor or Admin)
courseRouter.post(
  '/:id/submit-for-approval',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(submitForApprovalSchema),
  courseController.submitForApproval
);

// Administrator course review (Approve / Request Revisions / Reject + feedback + optional publish)
courseRouter.post(
  '/:id/review',
  authenticateUser,
  requireRole(Role.ADMIN),
  validate(reviewCourseSchema),
  courseController.reviewCourse
);

// Retrieve course review & approval status history + readiness checklist (Owner Instructor or Admin)
courseRouter.get(
  '/:id/review-history',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  courseController.getCourseReviewHistory
);

// Course version history & snapshots (Author Instructor or Admin)
courseRouter.get(
  '/:id/versions',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  courseController.listCourseVersions
);

courseRouter.post(
  '/:id/versions',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(createCourseVersionSchema),
  courseController.createCourseVersion
);

// Get course enrollments roster (Author Instructor or Admin)
courseRouter.get(
  '/:id/enrollments',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  courseController.getCourseEnrollments
);

// Broadcast course announcement to enrolled learners (Author Instructor or Admin)
courseRouter.post(
  '/:id/announcements',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  courseController.createCourseAnnouncement
);

// List announcements for a course (Enrolled Student, assigned Instructor, or Admin)
courseRouter.get(
  '/:id/announcements',
  authenticateUser,
  courseController.getCourseAnnouncements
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

// Drop or withdraw from a course according to cancellation policy
courseRouter.post(
  '/:courseId/drop',
  authenticateUser,
  enrollmentController.dropCourse
);

courseRouter.post(
  '/:courseId/unenroll',
  authenticateUser,
  enrollmentController.dropCourse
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

// -------------------------------------------------------------
// Rubrics, Assignments, Discussions & Training Sessions (Phase 8)
// -------------------------------------------------------------

courseRouter.get('/:courseId/rubrics', authenticateUser, trainerWorkspaceController.listCourseRubrics);
courseRouter.post(
  '/:courseId/rubrics',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(createRubricSchema),
  trainerWorkspaceController.createRubric
);
courseRouter.put(
  '/:courseId/rubrics/:rubricId',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(createRubricSchema),
  trainerWorkspaceController.updateRubric
);
courseRouter.delete(
  '/:courseId/rubrics/:rubricId',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  trainerWorkspaceController.deleteRubric
);

courseRouter.get('/:courseId/assignments', authenticateUser, trainerWorkspaceController.listCourseAssignments);
courseRouter.post(
  '/:courseId/assignments',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(createAssignmentSchema),
  trainerWorkspaceController.createAssignment
);
courseRouter.patch(
  '/:courseId/assignments/:assignmentId',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(updateAssignmentSchema),
  trainerWorkspaceController.updateAssignment
);
courseRouter.delete(
  '/:courseId/assignments/:assignmentId',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  trainerWorkspaceController.deleteAssignment
);
courseRouter.post(
  '/:courseId/assignments/:assignmentId/submit',
  authenticateUser,
  validate(submitAssignmentSchema),
  trainerWorkspaceController.submitAssignment
);

courseRouter.get('/:courseId/discussions', authenticateUser, trainerWorkspaceController.listDiscussions);
courseRouter.post(
  '/:courseId/discussions',
  authenticateUser,
  validate(createDiscussionPostSchema),
  trainerWorkspaceController.createDiscussionPost
);
courseRouter.patch(
  '/:courseId/discussions/:discussionId/moderate',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(moderateDiscussionSchema),
  trainerWorkspaceController.moderateDiscussionPost
);
courseRouter.delete(
  '/:courseId/discussions/:discussionId',
  authenticateUser,
  trainerWorkspaceController.deleteDiscussionPost
);

courseRouter.get('/:courseId/sessions', authenticateUser, trainerWorkspaceController.listTrainingSessions);
courseRouter.post(
  '/:courseId/sessions',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(createTrainingSessionSchema),
  trainerWorkspaceController.createTrainingSession
);
courseRouter.delete(
  '/:courseId/sessions/:sessionId',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  trainerWorkspaceController.deleteTrainingSession
);
courseRouter.put(
  '/:courseId/sessions/:sessionId/attendance',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(markAttendanceSchema),
  trainerWorkspaceController.markSessionAttendance
);

// Structured Course Prerequisites (Trainer Owner or Admin)
courseRouter.get('/:courseId/prerequisites', optionalAuthenticateUser, recommendationController.listCoursePrerequisites);
courseRouter.post(
  '/:courseId/prerequisites',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  validate(coursePrerequisiteInputSchema),
  recommendationController.addCoursePrerequisite
);
courseRouter.delete(
  '/:courseId/prerequisites/:prerequisiteCourseId',
  authenticateUser,
  requireRole(Role.INSTRUCTOR, Role.ADMIN),
  recommendationController.removeCoursePrerequisite
);
