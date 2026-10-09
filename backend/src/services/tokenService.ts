import jwt, { SignOptions } from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { Role } from '@prisma/client';

export interface AuthTokenPayload {
  userId: string;
  email: string;
  role: Role;
  jti: string;
}

export interface PasswordResetTokenPayload {
  userId: string;
  email: string;
  purpose: 'PASSWORD_RESET';
  hashFingerprint: string;
  jti: string;
}

// In-memory blacklist for revoked JWT IDs (jti)
// Tokens expire naturally in 24h, so set entries can be pruned periodically
const revokedTokens = new Set<string>();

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
      }
    } catch {
      // Ignore invalid token decoding during logout
    }
  },

  isTokenRevoked(jti: string): boolean {
    return revokedTokens.has(jti);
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
