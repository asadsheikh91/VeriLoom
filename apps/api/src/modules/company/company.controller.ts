import type { UserRole } from '@prisma/client';
import type { Request, Response } from 'express';
import { ok, fail } from '../../utils/responses';
import { companyService } from './company.service';
import type {
  CandidateUserIdParams,
  CompareCandidatesQuery,
  ListCandidatesQuery
} from './company.validation';

type AuthReq = Request & { auth?: { userId: string; role: UserRole } };
type ValidatedReq = Request & {
  auth?: { userId: string; role: UserRole };
  validated?: { body?: unknown; params?: unknown; query?: unknown };
};
type ValidatedQueryReq = AuthReq & { validated?: { query?: unknown } };

export const listCandidates = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const query = (req.validated?.query ?? req.query) as ListCandidatesQuery;
  const result = await companyService.listCandidates(query);
  ok(res, result);
};

export const getCandidateDetail = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const params = (req.validated?.params ?? req.params) as CandidateUserIdParams;
  const result = await companyService.getCandidateDetail(params.userId);
  ok(res, result);
};

export const compareCandidates = async (req: ValidatedQueryReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const query = (req.validated?.query ?? req.query) as CompareCandidatesQuery;
  const result = await companyService.compareCandidates(query);
  ok(res, result);
};

