import { z } from 'zod';

export const trackIdParamsSchema = z.object({
  trackId: z.string().uuid()
});

export const myTrackIdParamsSchema = z.object({
  trackId: z.string().uuid()
});

export const adminRefreshParamsSchema = z.object({
  userId: z.string().uuid(),
  trackId: z.string().uuid()
});

export type TrackIdParams = z.infer<typeof trackIdParamsSchema>;
export type MyTrackIdParams = z.infer<typeof myTrackIdParamsSchema>;
export type AdminRefreshParams = z.infer<typeof adminRefreshParamsSchema>;

