import type { Express } from 'express';
import { validateRequest } from '../../middleware/validate-request.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { loginBodySchema, registerBodySchema } from './auth.validation';
import { registerController, loginController, meController } from './auth.controller';
import { requireAuth } from '../../middleware/require-auth.middleware';
import { getMyProfile } from '../profiles/profiles.controller';

export const registerAuthModuleRoutes = (app: Express) => {
  app.get('/api/auth/me/profile', requireAuth, asyncHandler(getMyProfile));

  app.post(
    '/api/auth/login',
    validateRequest({ body: loginBodySchema }),
    asyncHandler(loginController)
  );

  app.post(
    '/api/auth/register',
    validateRequest({ body: registerBodySchema }),
    asyncHandler(registerController)
  );

  app.get('/api/auth/me', requireAuth, asyncHandler(meController));
};

