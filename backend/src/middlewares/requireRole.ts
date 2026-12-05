import { Request, Response, NextFunction } from 'express';
import { Role, TrainerApprovalStatus } from '@prisma/client';
import { ApiError } from '../utils/apiError.js';
import '../types/auth.js';

export const requireRole = (...allowedRoles: Role[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.', 'UNAUTHORIZED'));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(
          `Access denied. Requires one of the following roles: [${allowedRoles.join(', ')}].`,
          'FORBIDDEN'
        )
      );
    }

    // Enforce administrator trainer approval when the instructor account is explicitly PENDING or REJECTED
    if (
      req.user.role === Role.INSTRUCTOR &&
      (req.user.trainerApprovalStatus === TrainerApprovalStatus.PENDING ||
        req.user.trainerApprovalStatus === TrainerApprovalStatus.REJECTED)
    ) {
      return next(
        ApiError.forbidden(
          'Trainer account approval is required before accessing instructor tools. Please wait for administrator approval.',
          'TRAINER_APPROVAL_REQUIRED'
        )
      );
    }

    next();
  };
};
