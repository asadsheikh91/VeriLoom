import type { Express } from 'express';
import { asyncHandler } from '../../utils/async-handler';
import { completeProfileController, meController, resolveRoleController } from './auth.controller';
import { requireAuth } from '../../middleware/require-auth.middleware';
import { getMyProfile } from '../profiles/profiles.controller';

export const registerAuthModuleRoutes = (app: Express) => {
  app.get('/api/auth/me/profile', requireAuth, asyncHandler(getMyProfile));
  app.get('/api/auth/me', requireAuth, asyncHandler(meController));
  app.post('/api/auth/resolve-role', requireAuth, asyncHandler(resolveRoleController));
  app.post('/api/auth/complete-profile', requireAuth, asyncHandler(completeProfileController));
};
