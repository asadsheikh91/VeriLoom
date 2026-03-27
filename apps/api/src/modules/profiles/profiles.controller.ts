import type { Request, Response } from 'express';
import { ok, fail } from '../../utils/responses';
import { profilesService } from './profiles.service';
import { requireLocalUserId, requireLocalRole } from '../../auth/request-access';
import type {
  CreateCompanyProfileBody,
  CreateIndividualProfileBody,
  UpdateCompanyProfileBody,
  UpdateIndividualProfileBody
} from './profiles.validation';

export const getMyProfile = async (req: Request, res: Response): Promise<void> => {
  const userId = requireLocalUserId(req);
  const role = requireLocalRole(req);
  const profile = await profilesService.getProfileForUser(userId, role);
  ok(res, profile);
};

export const createIndividualProfile = async (req: Request, res: Response): Promise<void> => {
  const userId = requireLocalUserId(req);
  const role = requireLocalRole(req);
  const body = (req.validated?.body ?? req.body) as CreateIndividualProfileBody;
  const profile = await profilesService.createIndividualProfile(userId, role, body);
  ok(res, profile, 201);
};

export const getIndividualProfileMe = async (req: Request, res: Response): Promise<void> => {
  const userId = requireLocalUserId(req);
  const profile = await profilesService.getIndividualProfileMe(userId);
  if (!profile) {
    fail(res, 404, 'Individual profile not found', { code: 'PROFILE_NOT_FOUND' });
    return;
  }
  ok(res, profile);
};

export const updateIndividualProfileMe = async (req: Request, res: Response): Promise<void> => {
  const userId = requireLocalUserId(req);
  const role = requireLocalRole(req);
  const body = (req.validated?.body ?? req.body) as UpdateIndividualProfileBody;
  const profile = await profilesService.updateIndividualProfileMe(userId, role, body);
  ok(res, profile);
};

export const createCompanyProfile = async (req: Request, res: Response): Promise<void> => {
  const userId = requireLocalUserId(req);
  const role = requireLocalRole(req);
  const body = (req.validated?.body ?? req.body) as CreateCompanyProfileBody;
  const profile = await profilesService.createCompanyProfile(userId, role, body);
  ok(res, profile, 201);
};

export const getCompanyProfileMe = async (req: Request, res: Response): Promise<void> => {
  const userId = requireLocalUserId(req);
  const profile = await profilesService.getCompanyProfileMe(userId);
  if (!profile) {
    fail(res, 404, 'Company profile not found', { code: 'PROFILE_NOT_FOUND' });
    return;
  }
  ok(res, profile);
};

export const updateCompanyProfileMe = async (req: Request, res: Response): Promise<void> => {
  const userId = requireLocalUserId(req);
  const role = requireLocalRole(req);
  const body = (req.validated?.body ?? req.body) as UpdateCompanyProfileBody;
  const profile = await profilesService.updateCompanyProfileMe(userId, role, body);
  ok(res, profile);
};
