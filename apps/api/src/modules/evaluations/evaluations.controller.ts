import type { UserRole } from '@prisma/client';
import type { Request, Response } from 'express';
import { ok, fail } from '../../utils/responses';
import { evaluationsService } from './evaluations.service';
import type {
  GenerateQuestionsBody,
  ScoreAnswersBody,
  StartEvaluationBody,
  SubmitAnswersBody
} from './evaluations.validation';

type AuthReq = Request & { auth?: { userId: string; role: UserRole } };
type ValidatedReq = Request & {
  auth?: { userId: string; role: UserRole };
  validated?: { body?: unknown; params?: unknown };
};

export const startEvaluation = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const body = (req.validated?.body ?? req.body) as StartEvaluationBody;
  const result = await evaluationsService.startEvaluation(auth.userId, auth.role, body);
  ok(res, result, 201);
};

export const getEvaluationBySubmission = async (req: AuthReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const submissionId = (req.params as { submissionId?: string }).submissionId;
  if (!submissionId) {
    fail(res, 400, 'Missing submissionId', { code: 'BAD_REQUEST' });
    return;
  }
  const result = await evaluationsService.getEvaluationBySubmissionId(submissionId, {
    userId: auth.userId,
    role: auth.role
  });
  ok(res, result);
};

export const getQuestions = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const params = (req.validated?.params ?? req.params) as { evaluationId: string };
  const questions = await evaluationsService.listQuestions(params.evaluationId, {
    userId: auth.userId,
    role: auth.role
  });
  ok(res, questions);
};

export const submitAnswers = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const params = (req.validated?.params ?? req.params) as { evaluationId: string };
  const body = (req.validated?.body ?? req.body) as SubmitAnswersBody;
  const result = await evaluationsService.submitAnswers(
    params.evaluationId,
    { userId: auth.userId, role: auth.role },
    body
  );
  ok(res, result);
};

export const finalizeEvaluation = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const params = (req.validated?.params ?? req.params) as { evaluationId: string };
  const evaluation = await evaluationsService.finalize(params.evaluationId, {
    userId: auth.userId,
    role: auth.role
  });
  ok(res, evaluation);
};

export const generateQuestions = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const params = (req.validated?.params ?? req.params) as { evaluationId: string };
  const body = (req.validated?.body ?? req.body) as GenerateQuestionsBody;
  const questions = await evaluationsService.generateQuestions(params.evaluationId, auth, body);
  ok(res, questions);
};

export const scoreAnswers = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const params = (req.validated?.params ?? req.params) as { evaluationId: string };
  const body = (req.validated?.body ?? req.body) as ScoreAnswersBody;
  const evaluation = await evaluationsService.scoreAnswers(params.evaluationId, auth, body);
  ok(res, evaluation);
};

