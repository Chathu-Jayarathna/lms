import jwt, { SignOptions } from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { prisma } from '../lib/prisma.js';
import { Role } from '@prisma/client';

export interface AuthTokenPayload {
  userId: string;
  email: string;
  role: Role;
  jti: string;
  exp?: number;
}

export interface PasswordResetTokenPayload {
  userId: string;
  email: string;
  purpose: 'PASSWORD_RESET';
  hashFingerprint: string;
  jti: string;
}

// Fast in-process cache paired with PostgreSQL RevokedToken persistence
const revokedTokens = new Set<string>();

async function persistRevocation(jti: string, userId?: string, expSeconds?: number): Promise<void> {
  try {
    const repo = (prisma as any)?.revokedToken;
    if (!repo || typeof repo.upsert !== 'function') return;

    const expiresAt = expSeconds
      ? new Date(expSeconds * 1000)
      : new Date(Date.now() + 24 * 60 * 60 * 1000);

    await repo.upsert({
      where: { jti },
      create: { jti, userId: userId || null, expiresAt },
      update: { expiresAt },
    });

    // Opportunistically prune already-expired revocation entries
    if (typeof repo.deleteMany === 'function') {
      void repo.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(() => {});
    }
  } catch {
    // Non-blocking fallback to in-memory cache when running isolated mocks
  }
}

export const tokenService = {
  signAuthToken(user: { id: string; email: string; role: Role }): string {
    const jti = crypto.randomUUID();
    const payload: Omit<AuthTokenPayload, 'jti'> & { jti: string } = {
      userId: user.id,
      email: user.email,
      role: user.role,
      jti,
    };

    const options: SignOptions = {
      expiresIn: env.JWT_EXPIRES_IN as any,
      issuer: 'tgl-lms-auth',
    };

    return jwt.sign(payload, env.JWT_SECRET, options);
  },

  verifyAuthToken(token: string): AuthTokenPayload {
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET, {
        issuer: 'tgl-lms-auth',
      }) as AuthTokenPayload;

      if (decoded.jti && revokedTokens.has(decoded.jti)) {
        throw ApiError.unauthorized('Token has been revoked upon logout. Please log in again.', 'TOKEN_REVOKED');
      }

      return decoded;
    } catch (err: unknown) {
      if (err instanceof ApiError) throw err;
      if (err instanceof jwt.TokenExpiredError) {
        throw ApiError.unauthorized('Authentication token has expired.', 'TOKEN_EXPIRED');
      }
      throw ApiError.unauthorized('Invalid authentication token.', 'INVALID_TOKEN');
    }
  },

  revokeToken(token: string): void {
    try {
      const decoded = jwt.decode(token) as AuthTokenPayload | null;
      if (decoded?.jti) {
        revokedTokens.add(decoded.jti);
        void persistRevocation(decoded.jti, decoded.userId, decoded.exp);
      }
    } catch {
      // Ignore invalid token decoding during logout
    }
  },

  async revokeTokenAsync(token: string): Promise<void> {
    try {
      const decoded = jwt.decode(token) as AuthTokenPayload | null;
      if (decoded?.jti) {
        revokedTokens.add(decoded.jti);
        await persistRevocation(decoded.jti, decoded.userId, decoded.exp);
      }
    } catch {
      // Ignore invalid token decoding during logout
    }
  },

  isTokenRevoked(jti: string): boolean {
    return revokedTokens.has(jti);
  },

  async isTokenRevokedAsync(jti: string): Promise<boolean> {
    if (!jti) return false;
    if (revokedTokens.has(jti)) return true;

    try {
      const repo = (prisma as any)?.revokedToken;
      if (!repo || typeof repo.findUnique !== 'function') return false;

      const record = await repo.findUnique({ where: { jti }, select: { jti: true } });
      if (record) {
        revokedTokens.add(jti);
        return true;
      }
    } catch {
      // Fallback safely on mock/offline checks
    }

    return false;
  },

  // Generates single-use cryptographic password reset token (15 mins lifetime)
  generatePasswordResetToken(user: { id: string; email: string; passwordHash: string }): string {
    const fingerprint = crypto
      .createHash('sha256')
      .update(user.passwordHash)
      .digest('hex')
      .slice(0, 16);

    const payload: PasswordResetTokenPayload = {
      userId: user.id,
      email: user.email,
      purpose: 'PASSWORD_RESET',
      hashFingerprint: fingerprint,
      jti: crypto.randomUUID(),
    };

    const options: SignOptions = {
      expiresIn: '15m',
      issuer: 'tgl-lms-password-reset',
    };

    return jwt.sign(payload, env.JWT_SECRET, options);
  },

  // Verifies password reset token and checks single-use fingerprint
  verifyPasswordResetToken(token: string, currentPasswordHash: string): PasswordResetTokenPayload {
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET, {
        issuer: 'tgl-lms-password-reset',
      }) as PasswordResetTokenPayload;

      if (decoded.purpose !== 'PASSWORD_RESET') {
        throw ApiError.badRequest('Invalid token purpose.', 'INVALID_RESET_TOKEN');
      }

      if (decoded.jti && revokedTokens.has(decoded.jti)) {
        throw ApiError.badRequest('This password reset token has already been used.', 'TOKEN_ALREADY_USED');
      }

      const expectedFingerprint = crypto
        .createHash('sha256')
        .update(currentPasswordHash)
        .digest('hex')
        .slice(0, 16);

      if (decoded.hashFingerprint !== expectedFingerprint) {
        throw ApiError.badRequest(
          'This password reset token is no longer valid or has already been used.',
          'TOKEN_ALREADY_USED'
        );
      }

      return decoded;
    } catch (err: unknown) {
      if (err instanceof ApiError) throw err;
      if (err instanceof jwt.TokenExpiredError) {
        throw ApiError.badRequest('Password reset token has expired. Please request a new one.', 'TOKEN_EXPIRED');
      }
      throw ApiError.badRequest('Invalid or corrupted password reset token.', 'INVALID_RESET_TOKEN');
    }
  },
};
