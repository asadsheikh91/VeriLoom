import type { Request, Response } from 'express';
import { ok } from '../../utils/responses';
import { adminService } from './admin.service';
import type { AdminListEvaluationsQuery, AdminListUsersQuery } from './admin.validation';
import { requireLocalRole } from '../../auth/request-access';

export const adminListUsers = async (req: Request, res: Response): Promise<void> => {
  const query = (req.validated?.query ?? req.query) as AdminListUsersQuery;
  const role = requireLocalRole(req);
  const result = await adminService.listUsers(role, query);
  ok(res, result);
};

export const adminGetUserById = async (req: Request, res: Response): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as { userId: string };
  const role = requireLocalRole(req);
  const result = await adminService.getUserById(role, params.userId);
  ok(res, result);
};

export const adminListEvaluations = async (req: Request, res: Response): Promise<void> => {
  const query = (req.validated?.query ?? req.query) as AdminListEvaluationsQuery;
  const role = requireLocalRole(req);
  const result = await adminService.listEvaluations(role, query);
  ok(res, result);
};

export const adminGetEvaluationById = async (req: Request, res: Response): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as { id: string };
  const role = requireLocalRole(req);
  const result = await adminService.getEvaluationById(role, params.id);
  ok(res, result);
};

