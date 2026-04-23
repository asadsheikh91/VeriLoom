import type { Request, Response } from 'express';
import { ok } from '../../utils/responses';
import { ApiError } from '../../errors/ApiError';
import { skillProfilesService } from './skill-profiles.service';
import type {
  AdminRefreshParams,
  MyTrackIdParams,
  TrackIdParams
} from './skill-profiles.validation';
import type { UserRole } from '@prisma/client';
import { requireLocalRole, requireLocalUserId } from '../../auth/request-access';

const getUserId = (req: Request): string => requireLocalUserId(req);

const getRole = (req: Request): UserRole => requireLocalRole(req);

export const refreshMySkillProfileForTrack = async (
  req: Request,
  res: Response
): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as TrackIdParams;
  const result = await skillProfilesService.refreshForUserAndTrack(getUserId(req), params.trackId);
  ok(res, result, 201);
};

export const listMySkillProfiles = async (
  req: Request,
  res: Response
): Promise<void> => {
  const profiles = await skillProfilesService.listMySkillProfiles(getUserId(req));
  ok(res, profiles);
};

export const getMySkillProfileForTrack = async (
  req: Request,
  res: Response
): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as MyTrackIdParams;
  const profile = await skillProfilesService.getMySkillProfileForTrack(getUserId(req), params.trackId);
  if (!profile) {
    throw new ApiError(
      'Skill profile not yet computed for this track. Complete a task and call POST /api/skill-profiles/refresh/:trackId.',
      404,
      { code: 'SKILL_PROFILE_NOT_FOUND' }
    );
  }
  ok(res, profile);
};

export const adminRefreshSkillProfileForUserTrack = async (
  req: Request,
  res: Response
): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as AdminRefreshParams;
  const result = await skillProfilesService.refreshForAdmin(
    getRole(req),
    params.userId,
    params.trackId
  );
  ok(res, result, 201);
};