import { z } from 'zod';

export const evaluationIdParamsSchema = z.object({
  evaluationId: z.string().uuid()
});

export const applicationEvaluationParamsSchema = z.object({
  applicationId: z.string().uuid()
});

export const stage2QuestionParamsSchema = z.object({
  evaluationId: z.string().uuid(),
  questionId: z.string().uuid()
});

export const lockAnswerBodySchema = z.object({
  answerText: z.string().max(50_000).nullable().optional(),
  skipped: z.boolean().default(false),
  timeSpentSeconds: z.number().int().min(0).max(3600).default(0)
});

export const followUpBodySchema = z.object({
  answerText: z.string().min(1).max(20_000)
});

export const proctoringEventBodySchema = z.object({
  type: z.enum([
    'FULLSCREEN_EXIT',
    'TAB_SWITCH',
    'WINDOW_BLUR',
    'CURSOR_LEFT',
    'CONTEXT_MENU',
    'COPY_PASTE_DETECTED'
  ]),
  occurredAt: z.string().datetime()
});

export const rescheduleRequestBodySchema = z.object({
  reason: z.string().min(10, 'Please explain why you need a reschedule').max(2000)
});

export const reEvaluationRequestBodySchema = z.object({
  reason: z.string().min(10, 'Please explain why you need re-evaluation').max(2000)
});

// ─── Admin ───────────────────────────────────────────────────

export const adminApproveStage2ParamsSchema = z.object({
  evaluationId: z.string().uuid()
});

export const adminRequestParamsSchema = z.object({
  requestId: z.string().uuid()
});

export const adminResolveRescheduleBodySchema = z.object({
  decision: z.enum(['APPROVED', 'DENIED']),
  newWindowEnd: z.string().datetime().optional(), // optional — defaults to 24h from now
  adminNote: z.string().max(1000).optional()
});

export const adminResolveReEvaluationBodySchema = z.object({
  decision: z.enum(['APPROVED', 'DENIED']),
  adminNote: z.string().max(1000).optional()
});

export const jobIdParamsForCompanySchema = z.object({
  jobId: z.string().uuid()
});

// ─── Types ───────────────────────────────────────────────────

export type LockAnswerBody = z.infer<typeof lockAnswerBodySchema>;
export type ProctoringEventBody = z.infer<typeof proctoringEventBodySchema>;
export type RescheduleRequestBody = z.infer<typeof rescheduleRequestBodySchema>;
export type ReEvaluationRequestBody = z.infer<typeof reEvaluationRequestBodySchema>;
export type AdminResolveRescheduleBody = z.infer<typeof adminResolveRescheduleBodySchema>;
export type AdminResolveReEvaluationBody = z.infer<typeof adminResolveReEvaluationBodySchema>;
