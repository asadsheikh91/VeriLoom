import type { Request, Response } from 'express';
import { ok } from '../../utils/responses';
import { requireLocalUserId } from '../../auth/request-access';
import { jobEvaluationsService } from './job-evaluations.service';
import type {
  LockAnswerBody,
  ProctoringEventBody,
  RescheduleRequestBody,
  ReEvaluationRequestBody,
  AdminResolveRescheduleBody,
  AdminResolveReEvaluationBody
} from './job-evaluations.validation';

// ─── Candidate ───────────────────────────────────────────────

export const listMyApplications = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  ok(res, await jobEvaluationsService.listMyApplications(candidateUserId));
};

export const getMyEvaluation = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const { applicationId } = req.validated?.params ?? req.params;
  const result = await jobEvaluationsService.getMyEvaluation(applicationId as string, candidateUserId);
  ok(res, result);
};

export const startStage2 = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const { evaluationId } = req.validated?.params ?? req.params;
  const result = await jobEvaluationsService.startStage2(evaluationId as string, candidateUserId);
  ok(res, result);
};

export const lockAnswer = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const { evaluationId, questionId } = req.validated?.params ?? req.params;
  const body = (req.validated?.body ?? req.body) as LockAnswerBody;
  const result = await jobEvaluationsService.lockAnswer(
    evaluationId as string,
    questionId as string,
    candidateUserId,
    body
  );
  ok(res, result);
};

export const completeStage2 = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const { evaluationId } = req.validated?.params ?? req.params;
  const result = await jobEvaluationsService.completeStage2(evaluationId as string, candidateUserId);
  ok(res, result);
};

export const forfeitStage2 = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const { evaluationId } = req.validated?.params ?? req.params;
  const result = await jobEvaluationsService.forfeitStage2(evaluationId as string, candidateUserId);
  ok(res, result);
};

export const suggestFollowUp = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const { evaluationId, questionId } = req.validated?.params ?? req.params;
  const body = (req.validated?.body ?? req.body) as { answerText: string };
  const result = await jobEvaluationsService.suggestFollowUp(
    evaluationId as string,
    questionId as string,
    candidateUserId,
    body.answerText
  );
  ok(res, result);
};

export const appendProctoringEvent = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const { evaluationId } = req.validated?.params ?? req.params;
  const body = (req.validated?.body ?? req.body) as ProctoringEventBody;
  const result = await jobEvaluationsService.appendProctoringEvent(
    evaluationId as string,
    candidateUserId,
    { type: body.type, occurredAt: body.occurredAt }
  );
  ok(res, result);
};

export const submitRescheduleRequest = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const { evaluationId } = req.validated?.params ?? req.params;
  const body = (req.validated?.body ?? req.body) as RescheduleRequestBody;
  const result = await jobEvaluationsService.submitRescheduleRequest(
    evaluationId as string,
    candidateUserId,
    body.reason
  );
  ok(res, result, 201);
};

export const submitReEvaluationRequest = async (req: Request, res: Response): Promise<void> => {
  const candidateUserId = requireLocalUserId(req);
  const { evaluationId } = req.validated?.params ?? req.params;
  const body = (req.validated?.body ?? req.body) as ReEvaluationRequestBody;
  const result = await jobEvaluationsService.submitReEvaluationRequest(
    evaluationId as string,
    candidateUserId,
    body.reason
  );
  ok(res, result, 201);
};

// ─── Company ─────────────────────────────────────────────────

export const getEvaluationsForJob = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const { jobId } = req.validated?.params ?? req.params;
  const result = await jobEvaluationsService.getEvaluationsForJob(jobId as string, companyUserId);
  ok(res, result);
};

export const getEvaluationDetail = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const { evaluationId } = req.validated?.params ?? req.params;
  const result = await jobEvaluationsService.getEvaluationDetail(evaluationId as string, companyUserId);
  ok(res, result);
};

// ─── Admin ───────────────────────────────────────────────────

export const adminApproveStage2Questions = async (req: Request, res: Response): Promise<void> => {
  const adminUserId = requireLocalUserId(req);
  const { evaluationId } = req.validated?.params ?? req.params;
  const result = await jobEvaluationsService.adminApproveStage2Questions(
    evaluationId as string,
    adminUserId
  );
  ok(res, result);
};

export const adminDenyStage2Questions = async (req: Request, res: Response): Promise<void> => {
  const { evaluationId } = req.validated?.params ?? req.params;
  const result = await jobEvaluationsService.adminDenyAndRegenerateStage2Questions(
    evaluationId as string
  );
  ok(res, result);
};

export const adminListPendingReviews = async (_req: Request, res: Response): Promise<void> => {
  const result = await jobEvaluationsService.adminListPendingReviews();
  ok(res, result);
};

export const adminListFailedEvaluations = async (_req: Request, res: Response): Promise<void> => {
  const result = await jobEvaluationsService.adminListFailedEvaluations();
  ok(res, result);
};

export const adminRetryStage1 = async (req: Request, res: Response): Promise<void> => {
  const { evaluationId } = req.validated?.params ?? req.params;
  const result = await jobEvaluationsService.adminRetryStage1(evaluationId as string);
  ok(res, result);
};

export const adminListAllRequests = async (_req: Request, res: Response): Promise<void> => {
  const result = await jobEvaluationsService.adminListAllRequests();
  ok(res, result);
};

export const adminResolveReschedule = async (req: Request, res: Response): Promise<void> => {
  const adminUserId = requireLocalUserId(req);
  const { requestId } = req.validated?.params ?? req.params;
  const body = (req.validated?.body ?? req.body) as AdminResolveRescheduleBody;
  const approved = body.decision === 'APPROVED';
  const result = await jobEvaluationsService.adminResolveReschedule(
    requestId as string,
    adminUserId,
    approved,
    body.newWindowEnd
  );
  ok(res, result);
};

export const adminResolveReEvaluation = async (req: Request, res: Response): Promise<void> => {
  const adminUserId = requireLocalUserId(req);
  const { requestId } = req.validated?.params ?? req.params;
  const body = (req.validated?.body ?? req.body) as AdminResolveReEvaluationBody;
  const result = await jobEvaluationsService.adminResolveReEvaluation(
    requestId as string,
    adminUserId,
    body.decision === 'APPROVED'
  );
  ok(res, result);
};
