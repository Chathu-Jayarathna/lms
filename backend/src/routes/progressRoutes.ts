import { Router } from 'express';
import { analyticsController } from '../controllers/analyticsController.js';
import { authenticateUser } from '../middlewares/auth.js';

export const progressRouter = Router();

// Student: Get overall progress summary, completed lessons, quiz scores, and course milestones
progressRouter.get('/summary', authenticateUser, analyticsController.getStudentProgressSummary);
