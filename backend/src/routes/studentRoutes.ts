import { Router } from 'express';
import { enrollmentController } from '../controllers/enrollmentController.js';
import { curriculumController } from '../controllers/curriculumController.js';
import { quizController } from '../controllers/quizController.js';
import { dashboardController } from '../controllers/dashboardController.js';
import { analyticsController } from '../controllers/analyticsController.js';
import { notificationController } from '../controllers/notificationController.js';
import { authenticateUser } from '../middlewares/auth.js';

export const studentRouter = Router();

// Student: Comprehensive dashboard overview, enrolled courses, and recent activity
studentRouter.get('/dashboard', authenticateUser, dashboardController.getStudentDashboard);

// Student: Overall progress summary and course completion breakdown
studentRouter.get('/progress', authenticateUser, analyticsController.getStudentProgressSummary);

// Student: List enrolled courses with calculated progress
studentRouter.get('/courses', authenticateUser, enrollmentController.getMyEnrolledCourses);

// Student: Detailed progress for a specific course (syllabus and quiz records)
studentRouter.get('/courses/:courseId/progress', authenticateUser, dashboardController.getStudentCourseProgress);

// Student: View specific lesson content and learning materials (enforces course enrollment)
studentRouter.get('/lessons/:lessonId', authenticateUser, curriculumController.getLessonById);

// Student: View past quiz attempts and results
studentRouter.get('/quiz-attempts', authenticateUser, quizController.getStudentQuizAttempts);

// Student: Notifications
studentRouter.get('/notifications', authenticateUser, notificationController.getNotifications);
studentRouter.patch('/notifications/:id/read', authenticateUser, notificationController.markAsRead);
studentRouter.post('/notifications/read-all', authenticateUser, notificationController.markAllAsRead);
