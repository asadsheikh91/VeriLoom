import type { Express } from 'express';
import { validateRequest } from '../../middleware/validate-request.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { requireAuth } from '../../middleware/require-auth.middleware';
import { requireRole } from '../../middleware/require-role.middleware';
import {
  listMyApplications,
  getMyEvaluation,
  startStage2,
  lockAnswer,
  completeStage2,
  suggestFollowUp,
  forfeitStage2,
  appendProctoringEvent,
  submitRescheduleRequest,
  submitReEvaluationRequest,
  getEvaluationsForJob,
  getEvaluationDetail,
  adminApproveStage2Questions,
  adminDenyStage2Questions,
  adminListPendingReviews,
  adminListFailedEvaluations,
  adminRetryStage1,
  adminListAllRequests,
  adminResolveReschedule,
  adminResolveReEvaluation
} from './job-evaluations.controller';
import {
  evaluationIdParamsSchema,
  applicationEvaluationParamsSchema,
  stage2QuestionParamsSchema,
  lockAnswerBodySchema,
  followUpBodySchema,
  proctoringEventBodySchema,
  rescheduleRequestBodySchema,
  reEvaluationRequestBodySchema,
  adminApproveStage2ParamsSchema,
  adminRequestParamsSchema,
  adminResolveRescheduleBodySchema,
  adminResolveReEvaluationBodySchema,
  jobIdParamsForCompanySchema
} from './job-evaluations.validation';

export const registerJobEvaluationsRoutes = (app: Express) => {
  // ─── Candidate: list own applications + evaluation progress ─
  app.get(
    '/api/job-applications/me',
    requireAuth,
    requireRole('INDIVIDUAL'),
    asyncHandler(listMyApplications)
  );

  // ─── Candidate: view own evaluation status ────────────────
  app.get(
    '/api/job-applications/:applicationId/evaluation',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: applicationEvaluationParamsSchema }),
    asyncHandler(getMyEvaluation)
  );

  // ─── Candidate: Stage 2 session lifecycle ─────────────────
  app.post(
    '/api/job-evaluations/:evaluationId/stage2/start',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: evaluationIdParamsSchema }),
    asyncHandler(startStage2)
  );

  app.put(
    '/api/job-evaluations/:evaluationId/stage2/questions/:questionId/answer',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: stage2QuestionParamsSchema, body: lockAnswerBodySchema }),
    asyncHandler(lockAnswer)
  );

  app.post(
    '/api/job-evaluations/:evaluationId/stage2/questions/:questionId/follow-up',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: stage2QuestionParamsSchema, body: followUpBodySchema }),
    asyncHandler(suggestFollowUp)
  );

  app.post(
    '/api/job-evaluations/:evaluationId/stage2/complete',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: evaluationIdParamsSchema }),
    asyncHandler(completeStage2)
  );

  app.post(
    '/api/job-evaluations/:evaluationId/stage2/forfeit',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: evaluationIdParamsSchema }),
    asyncHandler(forfeitStage2)
  );

  app.post(
    '/api/job-evaluations/:evaluationId/proctoring-events',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: evaluationIdParamsSchema, body: proctoringEventBodySchema }),
    asyncHandler(appendProctoringEvent)
  );

  // ─── Candidate: admin requests ────────────────────────────
  app.post(
    '/api/job-evaluations/:evaluationId/reschedule-request',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: evaluationIdParamsSchema, body: rescheduleRequestBodySchema }),
    asyncHandler(submitRescheduleRequest)
  );

  app.post(
    '/api/job-evaluations/:evaluationId/re-evaluation-request',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: evaluationIdParamsSchema, body: reEvaluationRequestBodySchema }),
    asyncHandler(submitReEvaluationRequest)
  );

  // ─── Company: view evaluations for their jobs ─────────────
  app.get(
    '/api/company/jobs/:jobId/evaluations',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ params: jobIdParamsForCompanySchema }),
    asyncHandler(getEvaluationsForJob)
  );

  app.get(
    '/api/company/evaluations/:evaluationId',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ params: evaluationIdParamsSchema }),
    asyncHandler(getEvaluationDetail)
  );

  // ─── Admin: Stage 2 question review ───────────────────────
  app.get(
    '/api/admin/job-evaluations/pending-reviews',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(adminListPendingReviews)
  );

  app.post(
    '/api/admin/job-evaluations/:evaluationId/stage2/approve',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: adminApproveStage2ParamsSchema }),
    asyncHandler(adminApproveStage2Questions)
  );

  app.post(
    '/api/admin/job-evaluations/:evaluationId/stage2/deny',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: adminApproveStage2ParamsSchema }),
    asyncHandler(adminDenyStage2Questions)
  );

  // ─── Admin: failed evaluations & retry ────────────────────
  app.get(
    '/api/admin/job-evaluations/failed',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(adminListFailedEvaluations)
  );

  app.post(
    '/api/admin/job-evaluations/:evaluationId/retry-stage1',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: adminApproveStage2ParamsSchema }),
    asyncHandler(adminRetryStage1)
  );

  // ─── Admin: request dashboard ─────────────────────────────
  app.get(
    '/api/admin/job-evaluation-requests',
    requireAuth,
    requireRole('ADMIN'),
    asyncHandler(adminListAllRequests)
  );

  app.post(
    '/api/admin/reschedule-requests/:requestId/resolve',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: adminRequestParamsSchema, body: adminResolveRescheduleBodySchema }),
    asyncHandler(adminResolveReschedule)
  );

  app.post(
    '/api/admin/re-evaluation-requests/:requestId/resolve',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: adminRequestParamsSchema, body: adminResolveReEvaluationBodySchema }),
    asyncHandler(adminResolveReEvaluation)
  );
};
