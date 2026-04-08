import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../errors/ApiError';
import { resolveRequestAccess } from '../auth/resolve-request-access';
import { asyncHandler } from '../utils/async-handler';

const requireAuthImpl = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    req.localAuth = await resolveRequestAccess(req);
    next();
  } catch (err) {
    if (err instanceof ApiError) {
      return next(err);
    }
    console.error('[requireAuth] unexpected error in resolveRequestAccess:', err);
    return next(new ApiError('Internal server error', 500, { code: 'AUTH_RESOLVE_FAILED' }));
  }
};

export const requireAuth = asyncHandler(requireAuthImpl);
