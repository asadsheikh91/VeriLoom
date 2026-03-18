import { z } from 'zod';

const uuidArrayFromQuery = z.preprocess((v) => {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') {
    const s = v.trim();
    if (!s) return [];
    return s.split(',').map((x) => x.trim()).filter(Boolean);
  }
  return [];
}, z.array(z.string().uuid()).min(1).max(20));

export const listCandidatesQuerySchema = z.object({
  trackId: z.string().uuid().optional(),
  verifiedLevel: z.enum(['UNVERIFIED', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
  minScore: z
    .preprocess((v) => (v === undefined || v === null || v === '' ? undefined : Number(v)), z.number().min(0).max(100))
    .optional()
});

export const candidateUserIdParamsSchema = z.object({
  userId: z.string().uuid()
});

export const compareCandidatesQuerySchema = z.object({
  trackId: z.string().uuid(),
  userIds: uuidArrayFromQuery
});

export type ListCandidatesQuery = z.infer<typeof listCandidatesQuerySchema>;
export type CandidateUserIdParams = z.infer<typeof candidateUserIdParamsSchema>;
export type CompareCandidatesQuery = z.infer<typeof compareCandidatesQuerySchema>;

