import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma.js';
import { passwordService } from '../services/passwordService.js';
import { tokenService } from '../services/tokenService.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';
import { Role, AccountStatus } from '@prisma/client';
import { Buffer } from 'node:buffer';

export const authController = {
  // POST /api/auth/register
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { name, email, password } = req.body;

      // 1. Check if user already exists
      const existingUser = await prisma.user.findUnique({
        where: { email },
        select: { id: true },
      });

      if (existingUser) {
        throw ApiError.conflict('An account with this email address already exists.', 'EMAIL_EXISTS');
      }

      // 2. Hash password securely
      const passwordHash = await passwordService.hashPassword(password);

      // 3. Prevent privilege escalation: public registration is strictly locked to STUDENT
      const user = await prisma.user.create({
        data: {
          name,
          email,
          passwordHash,
          role: Role.STUDENT,
          accountStatus: AccountStatus.ACTIVE,
        },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
          createdAt: true,
        },
      });

      // 4. Generate JWT auth token
      const token = tokenService.signAuthToken(user);

      // 5. Set secure HttpOnly session cookie
      res.cookie('access_token', token, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000,
        path: '/',
      });

      // 6. Record security audit log
      try {
        await prisma.auditLog.create({
          data: {
            actorId: user.id,
            action: 'USER_REGISTERED',
            entityType: 'User',
            entityId: user.id,
            metadata: JSON.stringify({ role: user.role, email: user.email }),
          },
        });
      } catch {
        // Non-blocking audit failure
      }

      logger.info('New student account registered successfully', { userId: user.id, role: user.role });

      ApiResponse.created(res, { token, user }, 'Account registered successfully.');
    } catch (err) {
      next(err);
    }
  },

  // POST /api/auth/login
  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email, password } = req.body;

      // 1. Fetch user by email
      const user = await prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          name: true,
          email: true,
          passwordHash: true,
          role: true,
          accountStatus: true,
        },
      });

      // Generic authentication error to prevent account enumeration
      if (!user) {
        throw ApiError.unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
      }

      // 2. Check account status
      if (user.accountStatus !== AccountStatus.ACTIVE) {
        throw ApiError.forbidden(
          'Your account has been deactivated or suspended. Please contact an administrator.',
          'ACCOUNT_DISABLED'
        );
      }

      // 3. Verify password hash
      const isPasswordValid = await passwordService.comparePassword(password, user.passwordHash);
      if (!isPasswordValid) {
        throw ApiError.unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
      }

      // 4. Generate JWT
      const token = tokenService.signAuthToken(user);

      // 5. Set secure HttpOnly cookie
      res.cookie('access_token', token, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000,
        path: '/',
      });

      // 6. Record audit log
      try {
        await prisma.auditLog.create({
          data: {
            actorId: user.id,
            action: 'USER_LOGGED_IN',
            entityType: 'User',
            entityId: user.id,
            metadata: JSON.stringify({ ip: req.ip }),
          },
        });
      } catch {
        // Non-blocking
      }

      logger.info('User authenticated successfully', { userId: user.id, role: user.role });

      const sanitizedUser = {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        accountStatus: user.accountStatus,
      };

      ApiResponse.success(res, { token, user: sanitizedUser }, 'Logged in successfully.');
    } catch (err) {
      next(err);
    }
  },

  // POST /api/auth/logout
  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      let token: string | undefined;

      // Extract from Authorization header or cookie
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7).trim();
      } else if (req.cookies?.access_token) {
        token = req.cookies.access_token;
      }

      if (token) {
        tokenService.revokeToken(token);
      }

      // Clear the HttpOnly session cookie
      res.clearCookie('access_token', {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
      });

      ApiResponse.success(res, null, 'Logged out successfully.');
    } catch (err) {
      next(err);
    }
  },

  // GET /api/auth/me
  async getCurrentUser(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw ApiError.unauthorized('User session not found.', 'UNAUTHORIZED');
      }

      ApiResponse.success(res, { user: req.user });
    } catch (err) {
      next(err);
    }
  },

  // POST /api/auth/forgot-password
  async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { email } = req.body;

      const user = await prisma.user.findUnique({
        where: { email },
        select: {
          id: true,
          email: true,
          passwordHash: true,
          accountStatus: true,
        },
      });

      let devResetToken: string | undefined;

      if (user && user.accountStatus === AccountStatus.ACTIVE) {
        // Generate single-use password reset token with fingerprint
        const resetToken = tokenService.generatePasswordResetToken(user);

        // Record audit event
        try {
          await prisma.auditLog.create({
            data: {
              actorId: user.id,
              action: 'PASSWORD_RESET_REQUESTED',
              entityType: 'User',
              entityId: user.id,
              metadata: JSON.stringify({ email: user.email }),
            },
          });
        } catch {
          // Non-blocking
        }

        logger.info('Password reset initiated for user', { userId: user.id });

        // In test or non-production environment, return token to permit automated testing
        if (env.NODE_ENV !== 'production') {
          devResetToken = resetToken;
        }
      } else {
        logger.info('Password reset requested for non-existent or inactive email');
      }

      // Generic response to prevent account enumeration
      ApiResponse.success(
        res,
        {
          message: 'If an account with that email exists, password reset instructions have been sent.',
          ...(devResetToken && { devResetToken }),
        },
        'Password reset request processed.'
      );
    } catch (err) {
      next(err);
    }
  },

  // POST /api/auth/reset-password
  async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { token, newPassword } = req.body;

      // Decode token without verification first to identify user
      let decoded: any;
      try {
        const parts = token.split('.');
        if (parts.length !== 3) throw new Error('Invalid token structure');
        decoded = JSON.parse(Buffer.from(parts[1], 'base64').toString('utf8'));
      } catch {
        throw ApiError.badRequest('Invalid or corrupted password reset token.', 'INVALID_RESET_TOKEN');
      }

      if (!decoded?.userId) {
        throw ApiError.badRequest('Invalid password reset token.', 'INVALID_RESET_TOKEN');
      }

      // Fetch user to obtain current password hash
      const user = await prisma.user.findUnique({
        where: { id: decoded.userId },
        select: {
          id: true,
          email: true,
          passwordHash: true,
          accountStatus: true,
        },
      });

      if (!user || user.accountStatus !== AccountStatus.ACTIVE) {
        throw ApiError.badRequest('Invalid or expired password reset token.', 'INVALID_RESET_TOKEN');
      }

      // Cryptographically verify token signature and single-use fingerprint
      tokenService.verifyPasswordResetToken(token, user.passwordHash);

      // Hash new password
      const newPasswordHash = await passwordService.hashPassword(newPassword);

      // Update password
      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: newPasswordHash,
        },
      });

      // Revoke the token so it cannot be used again
      tokenService.revokeToken(token);

      // Audit log
      try {
        await prisma.auditLog.create({
          data: {
            actorId: user.id,
            action: 'PASSWORD_RESET_COMPLETED',
            entityType: 'User',
            entityId: user.id,
            metadata: JSON.stringify({ email: user.email }),
          },
        });
      } catch {
        // Non-blocking
      }

      logger.info('Password reset completed successfully', { userId: user.id });

      ApiResponse.success(res, null, 'Password has been successfully updated. Please sign in with your new password.');
    } catch (err) {
      next(err);
    }
  },

  // PATCH /api/auth/profile
  async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw ApiError.unauthorized('User session not found.', 'UNAUTHORIZED');
      }

      const { name } = req.body;
      const updatedUser = await prisma.user.update({
        where: { id: req.user.id },
        data: { name },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          accountStatus: true,
          createdAt: true,
        },
      });

      ApiResponse.success(res, { user: updatedUser }, 'Profile updated successfully.');
    } catch (err) {
      next(err);
    }
  },

  // PUT /api/auth/password
  async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw ApiError.unauthorized('User session not found.', 'UNAUTHORIZED');
      }

      const { currentPassword, newPassword } = req.body;

      const user = await prisma.user.findUnique({
        where: { id: req.user.id },
        select: { id: true, passwordHash: true },
      });

      if (!user) {
        throw ApiError.notFound('User record not found.');
      }

      const isCurrentValid = await passwordService.comparePassword(currentPassword, user.passwordHash);
      if (!isCurrentValid) {
        throw ApiError.badRequest('Current password does not match.', 'INVALID_CURRENT_PASSWORD');
      }

      const newPasswordHash = await passwordService.hashPassword(newPassword);
      await prisma.user.update({
        where: { id: req.user.id },
        data: { passwordHash: newPasswordHash },
      });

      ApiResponse.success(res, null, 'Password updated successfully.');
    } catch (err) {
      next(err);
    }
  },
};
