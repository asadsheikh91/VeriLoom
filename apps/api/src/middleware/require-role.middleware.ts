import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@prisma/client';
import { ApiError } from '../errors/ApiError';

type AuthedRequest = Request & { auth?: { role: UserRole } };

export const requireRole =
  (...roles: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    const auth = (req as AuthedRequest).auth;
    const role = auth?.role;

    if (!role || !roles.includes(role)) {
      return next(new ApiError('Forbidden', 403, { code: 'FORBIDDEN' }));
    }

    return next();
  };

