import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';
import { ApiError } from '../utils/apiError.js';
import { logger } from '../utils/logger.js';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new ApiError(404, `Route ${req.method} ${req.originalUrl} was not found.`, 'ROUTE_NOT_FOUND'));
}

interface MongoLikeError extends Error {
  code?: number;
  keyValue?: Record<string, unknown>;
  name: string;
  status?: number;
}

export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (res.headersSent) return;

  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed.',
        details: error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      },
    });
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.statusCode).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
    });
    return;
  }

  const mongoError = error as MongoLikeError;

  if (mongoError?.code === 11000) {
    res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_RESOURCE',
        message: 'An account with that email already exists.',
      },
    });
    return;
  }

  if (mongoError?.name === 'ValidationError') {
    res.status(400).json({
      success: false,
      error: {
        code: 'DATABASE_VALIDATION_ERROR',
        message: 'The submitted data is invalid.',
      },
    });
    return;
  }

  if (mongoError?.name === 'CastError') {
    res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_IDENTIFIER',
        message: 'The provided identifier is invalid.',
      },
    });
    return;
  }

  // Malformed JSON bodies produce a SyntaxError with status 400.
  const syntaxError = error as SyntaxError & { status?: number; type?: string };
  if (syntaxError?.type === 'entity.parse.failed' || (syntaxError instanceof SyntaxError && syntaxError.status === 400)) {
    res.status(400).json({
      success: false,
      error: { code: 'INVALID_JSON', message: 'The request body is not valid JSON.' },
    });
    return;
  }

  logger.error({ err: error, method: req.method, path: req.originalUrl }, 'Unhandled request error');

  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: env.isProduction
        ? 'An unexpected error occurred. Please try again later.'
        : error instanceof Error
          ? error.message
          : 'An unexpected error occurred.',
      ...(env.isProduction || !(error instanceof Error) ? {} : { stack: error.stack }),
    },
  });
}
