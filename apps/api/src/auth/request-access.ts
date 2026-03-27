import type { Request } from 'express';
import type { UserRole } from '@prisma/client';
import { ApiError } from '../errors/ApiError';

export function requireLocalUserId(req: Request): string {
  const userId = req.localAuth?.userId;
  if (!userId) {
    throw new ApiError('Unauthorized', 401, { code: 'UNAUTHORIZED' });
  }
  return userId;
}

export function requireLocalRole(req: Request): UserRole {
  const role = req.localAuth?.role;
  if (!role) {
    throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
  }
  return role;
}

export function requireUserAndRole(req: Request): { userId: string; role: UserRole } {
  return {
    userId: requireLocalUserId(req),
    role: requireLocalRole(req)
  };
}

/**
 * After `requireAuth`, userId is always set; role may still be unset while onboarding is incomplete.
 * Use only where route handlers intentionally allow pre-onboarding access (rare).
 */
export function requireLocalUserIdWithOptionalRole(req: Request): {
  userId: string;
  role: UserRole | undefined;
} {
  return {
    userId: requireLocalUserId(req),
    role: req.localAuth?.role
  };
}
