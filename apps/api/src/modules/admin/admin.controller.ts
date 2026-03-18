import type { UserRole } from '@prisma/client';
import type { Request, Response } from 'express';
import { ok, fail } from '../../utils/responses';
import { adminService } from './admin.service';
import type { AdminListEvaluationsQuery, AdminListUsersQuery } from './admin.validation';

type AuthReq = Request & { auth?: { userId: string; role: UserRole } };
type ValidatedReq = Request & {
  auth?: { userId: string; role: UserRole };
  validated?: { params?: unknown; query?: unknown };
};
type ValidatedQueryReq = AuthReq & { validated?: { query?: unknown } };

export const adminListUsers = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const query = (req.validated?.query ?? req.query) as AdminListUsersQuery;
  const result = await adminService.listUsers(auth.role, query);
  ok(res, result);
};

export const adminGetUserById = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const params = (req.validated?.params ?? req.params) as { userId: string };
  const result = await adminService.getUserById(auth.role, params.userId);
  ok(res, result);
};

export const adminListEvaluations = async (req: ValidatedQueryReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const query = (req.validated?.query ?? req.query) as AdminListEvaluationsQuery;
  const result = await adminService.listEvaluations(auth.role, query);
  ok(res, result);
};

export const adminGetEvaluationById = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const params = (req.validated?.params ?? req.params) as { id: string };
  const result = await adminService.getEvaluationById(auth.role, params.id);
  ok(res, result);
};

