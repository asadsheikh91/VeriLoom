import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { UserRole } from '@prisma/client';
import { config } from '../config';
import { ApiError } from '../errors/ApiError';
import type { JwtAuthPayload } from '../modules/auth/auth.types';

type AuthedRequest = Request & { auth?: { userId: string; role: UserRole } };

export const requireAuth = (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new ApiError('Unauthorized', 401, { code: 'UNAUTHORIZED' }));
  }

  const token = header.slice('Bearer '.length).trim();
  try {
    const payload = jwt.verify(token, config.jwt.secret) as JwtAuthPayload;
    (req as AuthedRequest).auth = {
      userId: payload.sub,
      role: payload.role
    };
    return next();
  } catch {
    return next(new ApiError('Unauthorized', 401, { code: 'UNAUTHORIZED' }));
  }
};

