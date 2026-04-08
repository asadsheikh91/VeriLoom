import { z } from 'zod';

export const userIdParamsSchema = z.object({
  userId: z.string().uuid()
});

export const evaluationIdParamsSchema = z.object({
  id: z.string().uuid()
});

export const adminListUsersQuerySchema = z.object({
  role: z.enum(['INDIVIDUAL', 'COMPANY', 'ADMIN']).optional(),
  limit: z
    .preprocess((v) => (v === undefined || v === null || v === '' ? undefined : Number(v)), z.number().int().min(1).max(100))
    .optional(),
  offset: z
    .preprocess((v) => (v === undefined || v === null || v === '' ? undefined : Number(v)), z.number().int().min(0).max(10000))
    .optional()
});

export const adminListEvaluationsQuerySchema = z.object({
  status: z.enum(['PENDING', 'COMPLETED']).optional(),
  limit: z
    .preprocess((v) => (v === undefined || v === null || v === '' ? undefined : Number(v)), z.number().int().min(1).max(200))
    .optional(),
  offset: z
    .preprocess((v) => (v === undefined || v === null || v === '' ? undefined : Number(v)), z.number().int().min(0).max(10000))
    .optional()
});

export const adminSuspendBodySchema = z.object({
  reason: z.string().max(2000).optional().nullable()
});

export type AdminListUsersQuery = z.infer<typeof adminListUsersQuerySchema>;
export type AdminListEvaluationsQuery = z.infer<typeof adminListEvaluationsQuerySchema>;
export type AdminSuspendBody = z.infer<typeof adminSuspendBodySchema>;

