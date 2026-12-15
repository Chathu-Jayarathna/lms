import { Router } from 'express';
import { enrollmentController } from '../controllers/enrollmentController.js';
import { curriculumController } from '../controllers/curriculumController.js';
import { programmeEnrollmentController } from '../controllers/programmeEnrollmentController.js';
import { quizController } from '../controllers/quizController.js';
import { dashboardController } from '../controllers/dashboardController.js';
import { analyticsController } from '../controllers/analyticsController.js';
import { notificationController } from '../controllers/notificationController.js';
import { studentLearningController } from '../controllers/studentLearningController.js';
import { trainerWorkspaceController } from '../controllers/trainerWorkspaceController.js';
import { competencyController } from '../controllers/competencyController.js';
import { recommendationController } from '../controllers/recommendationController.js';
import { authenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { Role } from '@prisma/client';
import { submitAssignmentSchema } from '../validations/trainerValidation.js';
import { submitStudentEvidenceSchema } from '../validations/competencyValidation.js';
import { analyticsQueryFilterSchema } from '../validations/reportValidation.js';
import {
  createLearningGoalSchema,
  updateLearningGoalSchema,
  dismissRecommendationSchema,
} from '../validations/recommendationValidation.js';
import { programmeEnrollmentRequestSchema } from '../validations/programmeValidation.js';

export const studentRouter = Router();

studentRouter.use(authenticateUser);
studentRouter.use(requireRole(Role.STUDENT, Role.ADMIN));

// Student: Comprehensive dashboard overview, enrolled courses, and recent activity
studentRouter.get('/dashboard', authenticateUser, dashboardController.getStudentDashboard);

// Student: Programme Enrollment Requests & Approvals
studentRouter.get('/programme-enrollments', authenticateUser, programmeEnrollmentController.getMyProgrammeEnrollments);
studentRouter.post(
  '/programmes/:id/enroll-request',
  authenticateUser,
  requireRole(Role.STUDENT),
  validate(programmeEnrollmentRequestSchema),
  programmeEnrollmentController.requestProgrammeEnrollment
);

// Student: Overall progress summary, course completion breakdown, and real-time analytics
studentRouter.get('/progress', authenticateUser, analyticsController.getStudentProgressSummary);
studentRouter.get('/progress/summary', authenticateUser, analyticsController.getStudentProgressSummary);
studentRouter.get(
  '/analytics',
  authenticateUser,
  validate({ query: analyticsQueryFilterSchema }),
  analyticsController.getStudentAnalytics
);

// Student: List enrolled courses with calculated progress
studentRouter.get('/courses', authenticateUser, enrollmentController.getMyEnrolledCourses);

// Student: Drop / withdraw from an enrolled course
studentRouter.post('/courses/:courseId/drop', authenticateUser, enrollmentController.dropCourse);

// Student: Detailed progress for a specific course (syllabus and quiz records)
studentRouter.get('/courses/:courseId/progress', authenticateUser, dashboardController.getStudentCourseProgress);

// Student: View specific lesson content and learning materials (enforces course enrollment)
studentRouter.get('/lessons/:lessonId', authenticateUser, curriculumController.getLessonById);

// Student: View past quiz attempts and results
studentRouter.get('/quiz-attempts', authenticateUser, quizController.getStudentQuizAttempts);

// Student: Notifications
studentRouter.get('/notifications', authenticateUser, notificationController.getNotifications);
studentRouter.get('/notifications/preferences', authenticateUser, notificationController.getPreferences);
studentRouter.patch('/notifications/preferences', authenticateUser, notificationController.updatePreferences);
studentRouter.patch('/notifications/:id/read', authenticateUser, notificationController.markAsRead);
studentRouter.patch('/notifications/:id/unread', authenticateUser, notificationController.markAsUnread);
studentRouter.post('/notifications/read-all', authenticateUser, notificationController.markAllAsRead);
studentRouter.delete('/notifications/:id', authenticateUser, notificationController.deleteNotification);

// Student: Lesson Bookmarks & Study History / Activity Feed
studentRouter.get('/bookmarks', authenticateUser, studentLearningController.listBookmarks);
studentRouter.post('/bookmarks', authenticateUser, studentLearningController.saveBookmark);
studentRouter.delete('/bookmarks/:lessonId', authenticateUser, studentLearningController.removeBookmark);
studentRouter.get('/activity', authenticateUser, studentLearningController.getStudyActivityHistory);

// Student: Assignments & Grades / Feedback
studentRouter.get('/assignments', authenticateUser, trainerWorkspaceController.listStudentAssignments);
studentRouter.post(
  '/assignments/:assignmentId/submit',
  authenticateUser,
  validate(submitAssignmentSchema),
  trainerWorkspaceController.submitAssignment
);

// Student: Employability Competency Profile & Evidence Portfolio
studentRouter.get('/competencies', authenticateUser, competencyController.getStudentCompetencies);
studentRouter.post(
  '/competencies/:competencyId/evidence',
  authenticateUser,
  validate(submitStudentEvidenceSchema),
  competencyController.submitStudentEvidence
);

// Student: Personalized Learning Path, Recommendations & Knowledge Gaps
studentRouter.get('/recommendations', authenticateUser, recommendationController.getRecommendations);
studentRouter.post('/recommendations/ai-brief', authenticateUser, recommendationController.getAiStudyBrief);
studentRouter.post(
  '/recommendations/dismiss',
  authenticateUser,
  validate(dismissRecommendationSchema),
  recommendationController.dismissRecommendation
);
studentRouter.delete(
  '/recommendations/dismiss/:recommendationKey',
  authenticateUser,
  recommendationController.restoreRecommendation
);

// Student: Learning Goals & Progress Against Goals
studentRouter.get('/goals', authenticateUser, recommendationController.listLearningGoals);
studentRouter.post('/goals', authenticateUser, validate(createLearningGoalSchema), recommendationController.createLearningGoal);
studentRouter.patch('/goals/:goalId', authenticateUser, validate(updateLearningGoalSchema), recommendationController.updateLearningGoal);
studentRouter.delete('/goals/:goalId', authenticateUser, recommendationController.deleteLearningGoal);
