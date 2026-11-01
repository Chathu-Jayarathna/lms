import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { logger } from '../utils/logger.js';

declare global {
  namespace Express {
    interface Request {
      id?: string;
      startTime?: number;
    }
  }
}

/**
 * Request correlation middleware.
 * Attaches a unique X-Request-ID header and measures operational request latency.
 */
export const requestCorrelation = (req: Request, res: Response, next: NextFunction): void => {
  const incomingId = req.header('x-request-id');
  const requestId =
    incomingId && typeof incomingId === 'string' && incomingId.length <= 64 && /^[a-zA-Z0-9_-]+$/.test(incomingId)
      ? incomingId
      : crypto.randomUUID();

  req.id = requestId;
  req.startTime = Date.now();

  res.setHeader('X-Request-ID', requestId);

  res.on('finish', () => {
    const durationMs = req.startTime ? Date.now() - req.startTime : 0;
    // Log failures or high-latency requests (>500ms) with request correlation
    if (res.statusCode >= 400 || durationMs > 500) {
      logger.info(`HTTP ${req.method} ${req.originalUrl} [${res.statusCode}] in ${durationMs}ms`, {
        requestId,
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        durationMs,
        ip: req.ip,
      });
    }
  });

  next();
};
