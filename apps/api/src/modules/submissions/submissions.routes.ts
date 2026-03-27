import type { Express } from 'express';
import { validateRequest } from '../../middleware/validate-request.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { requireAuth } from '../../middleware/require-auth.middleware';
import { requireRole } from '../../middleware/require-role.middleware';
import {
  createSubmission,
  listMySubmissions,
  getMySubmissionById,
  submitSubmission
} from './submissions.controller';
import {
  createSubmissionBodySchema,
  submissionIdParamsSchema
} from './submissions.validation';

export const registerSubmissionsModuleRoutes = (app: Express) => {
  app.post(
    '/api/submissions',
    requireAuth,
    requireRole('INDIVIDUAL', 'ADMIN'),
    validateRequest({ body: createSubmissionBodySchema }),
    asyncHandler(createSubmission)
  );

  app.get('/api/submissions/me', requireAuth, asyncHandler(listMySubmissions));

  app.get(
    '/api/submissions/me/:submissionId',
    requireAuth,
    validateRequest({ params: submissionIdParamsSchema }),
    asyncHandler(getMySubmissionById)
  );

  app.patch(
    '/api/submissions/me/:submissionId/submit',
    requireAuth,
    requireRole('INDIVIDUAL', 'ADMIN'),
    validateRequest({ params: submissionIdParamsSchema }),
    asyncHandler(submitSubmission)
  );
};
