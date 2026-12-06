import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../utils/apiError.js';
import { ApiResponse } from '../utils/apiResponse.js';
import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

export const errorHandler = (
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  // If response already committed, delegate to default Express handler
  if (res.headersSent) {
    return;
  }

  // Handle known ApiError instances
  if (err instanceof ApiError) {
    logger.warn(`Handled ApiError [${err.code}] on ${req.method} ${req.originalUrl}: ${err.message}`);
    ApiResponse.error(res, err.code, err.message, err.statusCode, err.details);
    return;
  }

  // Handle JSON parse errors
  if (err instanceof SyntaxError && 'status' in err && err.status === 400 && 'body' in err) {
    logger.warn(`Malformed JSON payload on ${req.method} ${req.originalUrl}`);
    ApiResponse.error(res, 'MALFORMED_JSON', 'Invalid JSON payload received in request body', 400);
    return;
  }

  // Handle JWT specific errors
  if (err.name === 'JsonWebTokenError') {
    ApiResponse.error(res, 'INVALID_TOKEN', 'The provided authentication token is invalid or malformed', 401);
    return;
  }
  if (err.name === 'TokenExpiredError') {
    ApiResponse.error(res, 'TOKEN_EXPIRED', 'Authentication token has expired. Please log in again.', 401);
    return;
  }

  // Handle Multer upload constraint errors (size limit, unexpected file)
  if (err.name === 'MulterError') {
    const code = (err as any).code;
    if (code === 'LIMIT_FILE_SIZE') {
      ApiResponse.error(res, 'PAYLOAD_TOO_LARGE', 'Uploaded file exceeds the maximum allowed size limit (25 MB).', 413);
      return;
    }
    ApiResponse.error(res, 'UPLOAD_ERROR', err.message || 'Invalid multipart upload request.', 400);
    return;
  }

  // Handle Prisma unique constraint violations (P2002)
  if (err.name === 'PrismaClientKnownRequestError' && (err as any).code === 'P2002') {
    const target = (err as any).meta?.target;
    const fieldName = Array.isArray(target) ? target.join(', ') : 'field';
    ApiResponse.error(
      res,
      'CONFLICT',
      `A record with this ${fieldName} already exists in the system.`,
      409
    );
    return;
  }

  // Handle Prisma foreign key constraint violations (P2003)
  if (err.name === 'PrismaClientKnownRequestError' && (err as any).code === 'P2003') {
    ApiResponse.error(
      res,
      'INVALID_REFERENCE',
      'Operation references a related record that does not exist or cannot be removed while referenced.',
      400
    );
    return;
  }

  // Handle Prisma record not found (P2025)
  if (err.name === 'PrismaClientKnownRequestError' && (err as any).code === 'P2025') {
    ApiResponse.error(res, 'NOT_FOUND', 'Requested database entity was not found.', 404);
    return;
  }

  // Handle Prisma database connectivity outages (P1001, P1002, initialization failure)
  if (
    err.name === 'PrismaClientInitializationError' ||
    (err.name === 'PrismaClientKnownRequestError' && ['P1001', 'P1002'].includes((err as any).code))
  ) {
    logger.error(`Database unavailable during ${req.method} ${req.originalUrl}`, err);
    ApiResponse.error(
      res,
      'SERVICE_UNAVAILABLE',
      'Database service is temporarily unavailable. Please retry shortly.',
      503
    );
    return;
  }

  // Log unhandled server errors
  logger.error(`Unhandled error on ${req.method} ${req.originalUrl}`, err);

  const isProduction = env.NODE_ENV === 'production';
  const message = isProduction
    ? 'An unexpected internal server error occurred.'
    : err.message || 'Internal server error';

  ApiResponse.error(res, 'INTERNAL_SERVER_ERROR', message, 500);
};
