import type { Express } from 'express';
import { validateRequest } from '../../middleware/validate-request.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { requireAuth } from '../../middleware/require-auth.middleware';
import { requireRole } from '../../middleware/require-role.middleware';

// Reuse existing modules for tracks/tasks admin management
import { createTrack, updateTrack } from '../tracks/tracks.controller';
import { createTask, updateTask } from '../tasks/tasks.controller';
import { createTrackBodySchema, trackIdParamsSchema, updateTrackBodySchema } from '../tracks/tracks.validation';
import { createTaskBodySchema, taskIdParamsSchema, updateTaskBodySchema } from '../tasks/tasks.validation';

import {
  adminDeleteJobPosting,
  adminDeleteUserAccount,
  adminGetEvaluationById,
  adminGetUserById,
  adminListEvaluations,
  adminListJobPostings,
  adminListUsers,
  adminSuspendUser,
  adminUnsuspendUser
} from './admin.controller';
import { companyJobIdParamsSchema } from '../company/company.validation';
import {
  adminListEvaluationsQuerySchema,
  adminListUsersQuerySchema,
  adminSuspendBodySchema,
  evaluationIdParamsSchema,
  userIdParamsSchema
} from './admin.validation';

export const registerAdminModuleRoutes = (app: Express) => {
  // Tracks management
  app.post(
    '/api/admin/tracks',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ body: createTrackBodySchema }),
    asyncHandler(createTrack)
  );
  app.patch(
    '/api/admin/tracks/:trackId',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: trackIdParamsSchema, body: updateTrackBodySchema }),
    asyncHandler(updateTrack)
  );

  // Tasks management
  app.post(
    '/api/admin/tasks',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ body: createTaskBodySchema }),
    asyncHandler(createTask)
  );
  app.patch(
    '/api/admin/tasks/:taskId',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: taskIdParamsSchema, body: updateTaskBodySchema }),
    asyncHandler(updateTask)
  );

  // Users management
  app.get(
    '/api/admin/users',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ query: adminListUsersQuerySchema }),
    asyncHandler(adminListUsers)
  );
  app.get(
    '/api/admin/users/:userId',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: userIdParamsSchema }),
    asyncHandler(adminGetUserById)
  );

  app.post(
    '/api/admin/users/:userId/suspend',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: userIdParamsSchema, body: adminSuspendBodySchema }),
    asyncHandler(adminSuspendUser)
  );

  app.post(
    '/api/admin/users/:userId/unsuspend',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: userIdParamsSchema }),
    asyncHandler(adminUnsuspendUser)
  );

  app.delete(
    '/api/admin/users/:userId',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: userIdParamsSchema }),
    asyncHandler(adminDeleteUserAccount)
  );

  // Evaluations management (basic)
  app.get(
    '/api/admin/evaluations',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ query: adminListEvaluationsQuerySchema }),
    asyncHandler(adminListEvaluations)
  );
  app.get(
    '/api/admin/evaluations/:id',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: evaluationIdParamsSchema }),
    asyncHandler(adminGetEvaluationById)
  );

  app.get(
    '/api/admin/job-postings',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(adminListJobPostings)
  );

  app.delete(
    '/api/admin/job-postings/:jobId',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: companyJobIdParamsSchema }),
    asyncHandler(adminDeleteJobPosting)
  );
};

