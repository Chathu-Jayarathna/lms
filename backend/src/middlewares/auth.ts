import { Request, Response, NextFunction } from 'express';
import { tokenService } from '../services/tokenService.js';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../utils/apiError.js';
import '../types/auth.js';

export const authenticateUser = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    let token: string | undefined;

    // 1. Check Bearer Authorization header
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    }

    // 2. Fallback to HttpOnly session cookie
    if (!token && req.cookies && (req.cookies.access_token || req.cookies.token)) {
      token = req.cookies.access_token || req.cookies.token;
    }

    if (!token) {
      throw ApiError.unauthorized('Authentication token is missing. Please sign in.', 'UNAUTHORIZED');
    }

    // Verify token cryptographic signature and expiration
    const payload = tokenService.verifyAuthToken(token);

    // Check PostgreSQL-backed token revocation list so logout persists across restarts
    if (payload.jti && (await tokenService.isTokenRevokedAsync(payload.jti))) {
      throw ApiError.unauthorized('Token has been revoked upon logout. Please log in again.', 'TOKEN_REVOKED');
    }

    // Verify user exists and status in database
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        accountStatus: true,
        trainerApprovalStatus: true,
        organizationId: true,
        departmentId: true,
        avatarFileId: true,
        avatarUrl: true,
        bio: true,
        timezone: true,
        dailyGoalMinutes: true,
        emailNotifications: true,
        studyReminders: true,
      },
    });

    if (!user) {
      throw ApiError.unauthorized('User account associated with this token no longer exists.', 'USER_NOT_FOUND');
    }

    // Prevent suspended / inactive accounts from authenticating
    if (user.accountStatus !== 'ACTIVE') {
      throw ApiError.forbidden(
        'Your account has been deactivated or suspended. Please contact an administrator.',
        'ACCOUNT_DISABLED'
      );
    }

    // Attach sanitized user and token to request object (passwordHash is never attached)
    req.user = user;
    req.token = token;

    next();
  } catch (err) {
    next(err);
  }
};

export const optionalAuthenticateUser = async (
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    let token: string | undefined;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    }

    if (!token && req.cookies && (req.cookies.access_token || req.cookies.token)) {
      token = req.cookies.access_token || req.cookies.token;
    }

    if (!token) {
      return next();
    }

    try {
      const payload = tokenService.verifyAuthToken(token);
      if (payload.jti && (await tokenService.isTokenRevokedAsync(payload.jti))) {
        return next();
      }
      const user = await prisma.user.findUnique({
        where: { id: payload.userId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
          trainerApprovalStatus: true,
          organizationId: true,
          departmentId: true,
        },
      });

      if (user && user.accountStatus === 'ACTIVE') {
        req.user = user;
        req.token = token;
      }
    } catch {
      // Optional authentication: ignore expired or invalid tokens and continue anonymously
    }

    next();
  } catch (err) {
    next(err);
  }
};
