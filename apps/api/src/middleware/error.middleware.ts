import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../errors/ApiError';
import { logger } from '../utils/logger';
import { fail } from '../utils/responses';

export const errorMiddleware = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  // Express error middleware signature includes `next`, but this middleware always
  // terminates the response so `next` is intentionally unused.
  void _next;

  if (err instanceof ZodError) {
    logger.warn('Validation error', {
      code: 'VALIDATION_ERROR',
      issues: err.issues.map((issue) => ({
        path: issue.path,
        message: issue.message,
        code: issue.code
      }))
    });

    fail(res, 400, 'Validation error', {
      code: 'VALIDATION_ERROR',
      details: err.issues
    });
    return;
  }

  if (err instanceof ApiError) {
    if (err.statusCode === 401) {
      logger.info(err.message, {
        code: err.code,
        statusCode: err.statusCode,
        details: err.details
      });
    } else {
      logger.warn(err.message, {
        code: err.code,
        statusCode: err.statusCode,
        details: err.details
      });
    }

    fail(res, err.statusCode, err.message, {
      code: err.code,
      details: err.details
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'Unknown error';
  const name = err instanceof Error ? err.name : undefined;
  const stack = err instanceof Error ? err.stack : undefined;

  logger.error('Unhandled error', {
    message,
    name,
    stack
  });

  fail(res, 500, 'Internal server error', {
    code: 'INTERNAL_SERVER_ERROR'
  });
};