import type { Express } from 'express';
import { validateRequest } from '../../middleware/validate-request.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { requireAuth } from '../../middleware/require-auth.middleware';
import { requireRole } from '../../middleware/require-role.middleware';
import { listTracks, getTrackBySlugOrId, createTrack, updateTrack } from './tracks.controller';
import {
  createTrackBodySchema,
  updateTrackBodySchema,
  trackIdParamsSchema,
  trackSlugParamsSchema
} from './tracks.validation';

export const registerTracksModuleRoutes = (app: Express) => {
  app.get('/api/tracks', asyncHandler(listTracks));
  app.get(
    '/api/tracks/:slugOrId',
    validateRequest({ params: trackSlugParamsSchema }),
    asyncHandler(getTrackBySlugOrId)
  );

  app.post(
    '/api/tracks',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ body: createTrackBodySchema }),
    asyncHandler(createTrack)
  );
  app.patch(
    '/api/tracks/:trackId',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: trackIdParamsSchema, body: updateTrackBodySchema }),
    asyncHandler(updateTrack)
  );
};
