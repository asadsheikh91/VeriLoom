import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../errors/ApiError';
import { logger } from '../utils/logger';
import { fail } from '../utils/responses';
import { debugLog } from '../utils/debug-log';

export const errorMiddleware = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) => {
  void _next;
  // #region agent log
  const errObj = err as { name?: unknown; message?: unknown };
  debugLog({
    runId: 'pre-fix',
    hypothesisId: 'H_RUNTIME_ERROR',
    location: 'src/middleware/error.middleware.ts:16',
    message: 'Error middleware caught error',
    data: {
      name: typeof errObj?.name === 'string' ? errObj.name : null,
      message: typeof errObj?.message === 'string' ? errObj.message.slice(0, 300) : null,
      isZod: err instanceof ZodError,
      isApiError: err instanceof ApiError
    },
    timestamp: Date.now()
  });
  // #endregion agent log

  if (err instanceof ZodError) {
    fail(res, 400, 'Validation error', { code: 'VALIDATION_ERROR', details: err.issues });
    return;
  }

  if (err instanceof ApiError) {
    logger.warn(err.message, { code: err.code, statusCode: err.statusCode });
    fail(res, err.statusCode, err.message, { code: err.code, details: err.details });
    return;
  }

  logger.error('Unhandled error', { err });

  fail(res, 500, 'Internal server error', { code: 'INTERNAL_SERVER_ERROR' });
};

