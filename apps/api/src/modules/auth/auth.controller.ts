import type { Request, Response } from 'express';
import { authService } from './auth.service';
import { ok, fail } from '../../utils/responses';
import { ApiError } from '../../errors/ApiError';

export const meController = async (req: Request, res: Response): Promise<void> => {
  try {
    const localUserId = req.localAuth?.userId;

    if (!localUserId) {
      fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
      return;
    }

    const user = await authService.getUserById(localUserId);

    if (!user) {
      fail(res, 404, 'User not found', { code: 'USER_NOT_FOUND' });
      return;
    }

    ok(res, user);
  } catch (err) {
    console.error('❌ /api/auth/me failed:', err);
    fail(res, 500, 'Internal server error', { code: 'INTERNAL_SERVER_ERROR' });
  }
};

export const resolveRoleController = async (req: Request, res: Response): Promise<void> => {
  try {
    const localUserId = req.localAuth?.userId;
    const clerkUserId = req.localAuth?.clerkUserId;
    if (!localUserId || !clerkUserId) {
      fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
      return;
    }

    const body = req.body as { role?: unknown };
    if (body.role !== 'INDIVIDUAL' && body.role !== 'COMPANY') {
      throw new ApiError('Role must be INDIVIDUAL or COMPANY', 400, {
        code: 'INVALID_ROLE'
      });
    }

    const user = await authService.resolveRole({
      localUserId,
      clerkUserId,
      role: body.role
    });
    ok(res, user);
  } catch (err) {
    if (err instanceof ApiError) {
      fail(res, err.statusCode, err.message, { code: err.code, details: err.details });
      return;
    }
    console.error('❌ /api/auth/resolve-role failed:', err);
    fail(res, 500, 'Internal server error', { code: 'INTERNAL_SERVER_ERROR' });
  }
};

export const completeProfileController = async (req: Request, res: Response): Promise<void> => {
  try {
    const localUserId = req.localAuth?.userId;
    const clerkUserId = req.localAuth?.clerkUserId;
    if (!localUserId || !clerkUserId) {
      fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
      return;
    }

    console.info('[auth.controller] complete-profile:start', { localUserId, clerkUserId });
    const body = req.body as {
      fullName?: unknown;
      role?: unknown;
      companyName?: unknown;
    };
    const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
    if (!fullName) {
      throw new ApiError('fullName is required', 400, { code: 'INVALID_FULL_NAME' });
    }
    if (body.role !== 'INDIVIDUAL' && body.role !== 'COMPANY') {
      throw new ApiError('Role must be INDIVIDUAL or COMPANY', 400, { code: 'INVALID_ROLE' });
    }

    let companyName: string | undefined;
    if (body.role === 'COMPANY') {
      const parsed = typeof body.companyName === 'string' ? body.companyName.trim() : '';
      if (!parsed) {
        throw new ApiError('companyName is required for company role', 400, {
          code: 'INVALID_COMPANY_NAME'
        });
      }
      companyName = parsed;
    }

    const user = await authService.completeProfile({
      localUserId,
      clerkUserId,
      fullName,
      role: body.role,
      companyName
    });
    console.info('[auth.controller] complete-profile:success', {
      localUserId,
      target: user.resolvedRedirect,
      role: user.role
    });

    ok(res, user);
  } catch (err) {
    if (err instanceof ApiError) {
      fail(res, err.statusCode, err.message, { code: err.code, details: err.details });
      return;
    }
    console.error('❌ /api/auth/complete-profile failed:', err);
    fail(res, 500, 'Internal server error', { code: 'INTERNAL_SERVER_ERROR' });
  }
};
