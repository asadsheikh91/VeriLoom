import type { Express } from 'express';
import { validateRequest } from '../../middleware/validate-request.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { requireAuth } from '../../middleware/require-auth.middleware';
import { requireRole } from '../../middleware/require-role.middleware';
import {
  createIndividualProfile,
  getIndividualProfileMe,
  updateIndividualProfileMe,
  createCompanyProfile,
  getCompanyProfileMe,
  updateCompanyProfileMe
} from './profiles.controller';
import {
  createIndividualProfileBodySchema,
  updateIndividualProfileBodySchema,
  createCompanyProfileBodySchema,
  updateCompanyProfileBodySchema
} from './profiles.validation';

export const registerProfilesModuleRoutes = (app: Express) => {
  app.post(
    '/api/profiles/individual',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ body: createIndividualProfileBodySchema }),
    asyncHandler(createIndividualProfile)
  );
  app.get(
    '/api/profiles/individual/me',
    requireAuth,
    requireRole('INDIVIDUAL'),
    asyncHandler(getIndividualProfileMe)
  );
  app.patch(
    '/api/profiles/individual/me',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ body: updateIndividualProfileBodySchema }),
    asyncHandler(updateIndividualProfileMe)
  );

  app.post(
    '/api/profiles/company',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ body: createCompanyProfileBodySchema }),
    asyncHandler(createCompanyProfile)
  );
  app.get(
    '/api/profiles/company/me',
    requireAuth,
    requireRole('COMPANY'),
    asyncHandler(getCompanyProfileMe)
  );
  app.patch(
    '/api/profiles/company/me',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ body: updateCompanyProfileBodySchema }),
    asyncHandler(updateCompanyProfileMe)
  );
};
