import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { ApiError } from '../utils/apiError.js';

interface ValidationTargets {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

export const validate = (schemas: ValidationTargets | ZodSchema) => {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if ('parse' in schemas && typeof schemas.parse === 'function') {
        // Direct body schema
        req.body = await schemas.parseAsync(req.body);
      } else {
        const targets = schemas as ValidationTargets;
        if (targets.body) {
          req.body = await targets.body.parseAsync(req.body);
        }
        if (targets.query) {
          req.query = await targets.query.parseAsync(req.query);
        }
        if (targets.params) {
          req.params = await targets.params.parseAsync(req.params);
        }
      }
      next();
    } catch (err: unknown) {
      if (err instanceof ZodError) {
        const formattedErrors = err.errors.map((e) => ({
          field: e.path.join('.'),
          message: e.message,
        }));
        next(ApiError.unprocessable('Invalid request data provided', 'VALIDATION_ERROR', formattedErrors));
      } else {
        next(err);
      }
    }
  };
};
