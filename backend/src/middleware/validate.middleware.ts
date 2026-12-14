import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { ApiError } from '../utils/apiError.js';

type Source = 'body' | 'params' | 'query';

/**
 * Validates and replaces request input with the parsed, typed result.
 * Query validation is exposed on req.validatedQuery because Express 4's
 * req.query is a prototype getter in some configurations.
 */
export function validate(schema: ZodSchema, source: Source = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      next(new ApiError(400, 'Request validation failed.', 'VALIDATION_ERROR', details));
      return;
    }

    if (source === 'query') {
      req.validatedQuery = result.data;
    } else {
      req[source] = result.data as never;
    }
    next();
  };
}
