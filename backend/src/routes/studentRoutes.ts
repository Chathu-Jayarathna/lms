import { Router } from 'express';
import { enrollmentController } from '../controllers/enrollmentController.js';
import { curriculumController } from '../controllers/curriculumController.js';
import { authenticateUser } from '../middlewares/auth.js';

export const studentRouter = Router();

// Student: List enrolled courses with calculated progress
studentRouter.get('/courses', authenticateUser, enrollmentController.getMyEnrolledCourses);

// Student: View specific lesson content and learning materials (enforces course enrollment)
studentRouter.get('/lessons/:lessonId', authenticateUser, curriculumController.getLessonById);
