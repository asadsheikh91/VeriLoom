import type { Request, Response } from 'express';
import { ok } from '../../utils/responses';
import { companyService } from './company.service';
import type {
  CandidateUserIdParams,
  CompareCandidatesQuery,
  ListCandidatesQuery
} from './company.validation';

export const listCandidates = async (req: Request, res: Response): Promise<void> => {
  const query = (req.validated?.query ?? req.query) as ListCandidatesQuery;
  const result = await companyService.listCandidates(query);
  ok(res, result);
};

export const getCandidateDetail = async (req: Request, res: Response): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as CandidateUserIdParams;
  const result = await companyService.getCandidateDetail(params.userId);
  ok(res, result);
};

export const compareCandidates = async (req: Request, res: Response): Promise<void> => {
  const query = (req.validated?.query ?? req.query) as CompareCandidatesQuery;
  const result = await companyService.compareCandidates(query);
  ok(res, result);
};

