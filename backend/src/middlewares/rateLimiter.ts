import rateLimit from 'express-rate-limit';
import { ApiResponse } from '../utils/apiResponse.js';
import { env } from '../config/env.js';

// Strict rate limiter for sensitive authentication & recovery endpoints
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: env.NODE_ENV === 'test' ? 1000 : 10, // 10 attempts per window per IP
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

