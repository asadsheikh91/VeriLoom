import type { Express } from 'express';
import { validateRequest } from '../../middleware/validate-request.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { requireAuth } from '../../middleware/require-auth.middleware';
import { requireRole } from '../../middleware/require-role.middleware';
import {
  adminRefreshSkillProfileForUserTrack,
  getMySkillProfileForTrack,
  listMySkillProfiles,
  refreshMySkillProfileForTrack
} from './skill-profiles.controller';
import {
  adminRefreshParamsSchema,
  myTrackIdParamsSchema,
  trackIdParamsSchema
} from './skill-profiles.validation';

export const registerSkillProfilesModuleRoutes = (app: Express) => {
  app.post(
    '/api/skill-profiles/refresh/:trackId',
    requireAuth,
    requireRole('INDIVIDUAL', 'ADMIN'),
    validateRequest({ params: trackIdParamsSchema }),
    asyncHandler(refreshMySkillProfileForTrack)
  );

  app.get('/api/skill-profiles/me', requireAuth, asyncHandler(listMySkillProfiles));

  app.get(
    '/api/skill-profiles/me/:trackId',
    requireAuth,
    validateRequest({ params: myTrackIdParamsSchema }),
    asyncHandler(getMySkillProfileForTrack)
  );

  // Optional admin recompute endpoint (role-protected).
  app.post(
    '/api/admin/skill-profiles/refresh/:userId/:trackId',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: adminRefreshParamsSchema }),
    asyncHandler(adminRefreshSkillProfileForUserTrack)
  );
};

