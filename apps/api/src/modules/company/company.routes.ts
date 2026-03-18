import type { Express } from 'express';
import { validateRequest } from '../../middleware/validate-request.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { requireAuth } from '../../middleware/require-auth.middleware';
import { requireRole } from '../../middleware/require-role.middleware';
import { compareCandidates, getCandidateDetail, listCandidates } from './company.controller';
import {
  candidateUserIdParamsSchema,
  compareCandidatesQuerySchema,
  listCandidatesQuerySchema
} from './company.validation';

export const registerCompanyModuleRoutes = (app: Express) => {
  app.get(
    '/api/company/candidates',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ query: listCandidatesQuerySchema }),
    asyncHandler(listCandidates)
  );

  app.get(
    '/api/company/candidates/compare',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ query: compareCandidatesQuerySchema }),
    asyncHandler(compareCandidates)
  );

  app.get(
    '/api/company/candidates/:userId',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ params: candidateUserIdParamsSchema }),
    asyncHandler(getCandidateDetail)
  );
};

