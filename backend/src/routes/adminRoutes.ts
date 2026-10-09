import { Router, Request, Response } from 'express';
import { authenticateUser } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { Role } from '@prisma/client';
import { ApiResponse } from '../utils/apiResponse.js';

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
