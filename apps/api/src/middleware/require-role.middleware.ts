import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@prisma/client';
import { ApiError } from '../errors/ApiError';

export const requireRole =
  (...roles: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    const role = req.localAuth?.role;

    if (!role || !roles.includes(role)) {
      return next(new ApiError('Forbidden', 403, { code: 'FORBIDDEN' }));
    }

    return next();
  };

