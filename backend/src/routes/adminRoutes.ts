import { Router, Request, Response } from 'express';
import { authenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { Role } from '@prisma/client';
import { ApiResponse } from '../utils/apiResponse.js';
import { dashboardController } from '../controllers/dashboardController.js';
import { reportController } from '../controllers/reportController.js';

export const adminRouter = Router();

// Protect all admin routes with authentication and server-side role check
adminRouter.use(authenticateUser);
adminRouter.use(requireRole(Role.ADMIN));

adminRouter.get('/overview', (req: Request, res: Response) => {
  ApiResponse.success(res, {
    message: 'Welcome to the Administrator Management Portal',
    adminId: req.user?.id,
    role: req.user?.role,
  });
});

// Administrator global aggregate dashboard
adminRouter.get('/dashboard', dashboardController.getAdminDashboard);

// Administrative report: Enrollments (filterable by Course, Programme, Status, Date)
adminRouter.get('/reports/enrollments', reportController.getEnrollmentReport);

// Administrative report: Completions (filterable by Course, Programme, Date)
adminRouter.get('/reports/completions', reportController.getCompletionReport);

// Administrative report: Assessments (filterable by Course, Quiz, Status, Date)
adminRouter.get('/reports/assessments', reportController.getAssessmentReport);
