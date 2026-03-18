import type { UserRole } from '@prisma/client';
import type { Request, Response } from 'express';
import { ok, fail } from '../../utils/responses';
import { skillProfilesService } from './skill-profiles.service';
import type {
  AdminRefreshParams,
  MyTrackIdParams,
  TrackIdParams
} from './skill-profiles.validation';

type AuthReq = Request & { auth?: { userId: string; role: UserRole } };
type ValidatedReq = Request & {
  auth?: { userId: string; role: UserRole };
  validated?: { body?: unknown; params?: unknown };
};

export const refreshMySkillProfileForTrack = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const params = (req.validated?.params ?? req.params) as TrackIdParams;
  const result = await skillProfilesService.refreshForUserAndTrack(auth.userId, params.trackId);
  ok(res, result, 201);
};

export const listMySkillProfiles = async (req: AuthReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const profiles = await skillProfilesService.listMySkillProfiles(auth.userId);
  ok(res, profiles);
};

export const getMySkillProfileForTrack = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const params = (req.validated?.params ?? req.params) as MyTrackIdParams;
  const result = await skillProfilesService.getMySkillProfileForTrack(auth.userId, params.trackId);
  ok(res, result);
};

export const adminRefreshSkillProfileForUserTrack = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const params = (req.validated?.params ?? req.params) as AdminRefreshParams;
  const result = await skillProfilesService.refreshForAdmin(auth.role, params.userId, params.trackId);
  ok(res, result, 201);
};

