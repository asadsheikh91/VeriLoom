import type { Request, Response } from 'express';
import { ok, fail } from '../../utils/responses';
import { profilesService } from './profiles.service';
import type {
  CreateCompanyProfileBody,
  CreateIndividualProfileBody,
  UpdateCompanyProfileBody,
  UpdateIndividualProfileBody
} from './profiles.validation';

type AuthReq = Request & { auth?: { userId: string; role: import('@prisma/client').UserRole } };
type ValidatedReq = Request & {
  auth?: { userId: string; role: import('@prisma/client').UserRole };
  validated?: { body?: unknown };
};

export const getMyProfile = async (req: AuthReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const profile = await profilesService.getProfileForUser(auth.userId, auth.role);
  ok(res, profile);
};

export const createIndividualProfile = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const body = (req.validated?.body ?? req.body) as CreateIndividualProfileBody;
  const profile = await profilesService.createIndividualProfile(auth.userId, auth.role, body);
  ok(res, profile, 201);
};

export const getIndividualProfileMe = async (req: AuthReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const profile = await profilesService.getIndividualProfileMe(auth.userId);
  if (!profile) {
    fail(res, 404, 'Individual profile not found', { code: 'PROFILE_NOT_FOUND' });
    return;
  }
  ok(res, profile);
};

export const updateIndividualProfileMe = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const body = (req.validated?.body ?? req.body) as UpdateIndividualProfileBody;
  const profile = await profilesService.updateIndividualProfileMe(auth.userId, auth.role, body);
  ok(res, profile);
};

export const createCompanyProfile = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const body = (req.validated?.body ?? req.body) as CreateCompanyProfileBody;
  const profile = await profilesService.createCompanyProfile(auth.userId, auth.role, body);
  ok(res, profile, 201);
};

export const getCompanyProfileMe = async (req: AuthReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const profile = await profilesService.getCompanyProfileMe(auth.userId);
  if (!profile) {
    fail(res, 404, 'Company profile not found', { code: 'PROFILE_NOT_FOUND' });
    return;
  }
  ok(res, profile);
};

export const updateCompanyProfileMe = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const body = (req.validated?.body ?? req.body) as UpdateCompanyProfileBody;
  const profile = await profilesService.updateCompanyProfileMe(auth.userId, auth.role, body);
  ok(res, profile);
};
