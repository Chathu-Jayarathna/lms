import rateLimit from 'express-rate-limit';
import { ApiResponse } from '../utils/apiResponse.js';
import { env } from '../config/env.js';

// Strict rate limiter for sensitive authentication & recovery endpoints
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: env.NODE_ENV === 'production' ? 10 : 1000, // 10 attempts in prod, generous in dev/test
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    ApiResponse.error(
      res,
      'RATE_LIMIT_EXCEEDED',
      'Too many authentication attempts. Please try again after 15 minutes.',
      429
    );
  },
  skip: () => env.NODE_ENV === 'test',
});

// General API rate limiter for standard endpoints
export const generalRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: env.NODE_ENV === 'test' ? 10000 : 120, // 120 requests per minute
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    ApiResponse.error(
      res,
      'RATE_LIMIT_EXCEEDED',
      'Too many requests sent to the server. Please slow down.',
      429
    );
  },
  skip: () => env.NODE_ENV === 'test',
});

// AI assistant rate limiter (per-user or IP) to prevent abuse and excessive token consumption
export const aiRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: env.NODE_ENV === 'test' ? 10000 : 30, // 30 requests per minute
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
  keyGenerator: (req) => (req as any).user?.id || req.ip || 'anonymous',
  handler: (_req, res) => {
    ApiResponse.error(
      res,
      'RATE_LIMIT_EXCEEDED',
      'AI assistant request limit exceeded. Please wait a moment before sending more queries.',
      429
    );
  },
  skip: () => env.NODE_ENV === 'test',
});

// Upload rate limiter to prevent denial-of-service through rapid binary submissions
export const uploadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: env.NODE_ENV === 'test' ? 10000 : 30, // 30 uploads per 15 minutes per user/IP
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
  keyGenerator: (req) => (req as any).user?.id || req.ip || 'anonymous',
  handler: (_req, res) => {
    ApiResponse.error(
      res,
      'RATE_LIMIT_EXCEEDED',
      'File upload rate limit exceeded. Please wait before uploading additional materials.',
      429
    );
  },
  skip: () => env.NODE_ENV === 'test',
});

// Password change rate limiter to prevent brute-force attacks and rapid password cycling
export const passwordChangeRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: env.NODE_ENV === 'test' ? 10000 : 10, // 10 password changes per hour per user
  standardHeaders: true,
  legacyHeaders: false,
  validate: false,
  keyGenerator: (req) => (req as any).user?.id || req.ip || 'anonymous',
  handler: (_req, res) => {
    ApiResponse.error(
      res,
      'RATE_LIMIT_EXCEEDED',
      'Password update rate limit exceeded. Please try again later.',
      429
    );
  },
  skip: () => env.NODE_ENV === 'test',
});


