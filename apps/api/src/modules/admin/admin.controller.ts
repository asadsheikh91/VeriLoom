import type { Request, Response } from 'express';
import { ok } from '../../utils/responses';
import { adminService } from './admin.service';
import type {
  AdminListEvaluationsQuery,
  AdminListUsersQuery,
  AdminSuspendBody
} from './admin.validation';
import { requireLocalRole, requireLocalUserId } from '../../auth/request-access';
import { companyJobsService } from '../company/company-jobs.service';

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

export const adminListJobPostings = async (_req: Request, res: Response): Promise<void> => {
  requireLocalRole(_req);
  const result = await companyJobsService.adminListJobs();
  ok(res, result);
};

export const adminDeleteJobPosting = async (req: Request, res: Response): Promise<void> => {
  requireLocalRole(req);
  const params = (req.validated?.params ?? req.params) as { jobId: string };
  const result = await companyJobsService.adminDeleteJob(params.jobId);
  ok(res, result);
};

export const adminSuspendUser = async (req: Request, res: Response): Promise<void> => {
  const role = requireLocalRole(req);
  const actorUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as { userId: string };
  const body = (req.validated?.body ?? req.body) as AdminSuspendBody;
  const result = await adminService.suspendUser(role, actorUserId, params.userId, body.reason);
  ok(res, result);
};

export const adminUnsuspendUser = async (req: Request, res: Response): Promise<void> => {
  const role = requireLocalRole(req);
  const actorUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as { userId: string };
  const result = await adminService.unsuspendUser(role, actorUserId, params.userId);
  ok(res, result);
};

export const adminDeleteUserAccount = async (req: Request, res: Response): Promise<void> => {
  const role = requireLocalRole(req);
  const actorUserId = requireLocalUserId(req);
  const params = (req.validated?.params ?? req.params) as { userId: string };
  const result = await adminService.deleteUserAccount(role, actorUserId, params.userId);
  ok(res, result);
};

