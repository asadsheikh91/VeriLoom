import { z } from 'zod';

const slugSchema = z.string().min(1).max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, 'Slug must be alphanumeric with optional hyphens');

export const createTrackBodySchema = z.object({
  title: z.string().min(1, 'title is required').max(500),
  slug: slugSchema,
  description: z.string().max(5000).optional()
});

export const updateTrackBodySchema = z.object({
  title: z.string().min(1).max(500).optional(),
  slug: slugSchema.optional(),
  description: z.string().max(5000).optional()
});

export const trackIdParamsSchema = z.object({
  trackId: z.string().uuid()
});

export const trackSlugParamsSchema = z.object({
  slugOrId: z.string().min(1)
});

export type CreateTrackBody = z.infer<typeof createTrackBodySchema>;
export type UpdateTrackBody = z.infer<typeof updateTrackBodySchema>;
