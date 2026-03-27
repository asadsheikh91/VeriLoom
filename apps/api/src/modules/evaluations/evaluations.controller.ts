import type { Request, Response } from 'express';
import { ok } from '../../utils/responses';
import { evaluationsService } from './evaluations.service';
import type {
  GenerateQuestionsBody,
  ScoreAnswersBody,
  StartEvaluationBody,
  SubmitAnswersBody
} from './evaluations.validation';
import type { UserRole } from '@prisma/client';
import {
  requireLocalUserIdWithOptionalRole,
  requireUserAndRole
} from '../../auth/request-access';

type AuthContext = {
  userId: string;
  role: UserRole;
};

type LooseAuthContext = {
  userId: string;
  role: UserRole | undefined;
};

const getAuthContext = (req: Request): AuthContext => requireUserAndRole(req);

const getLooseAuthContext = (req: Request): LooseAuthContext =>
  requireLocalUserIdWithOptionalRole(req);

export const startEvaluation = async (req: Request, res: Response): Promise<void> => {
  const body = (req.validated?.body ?? req.body) as StartEvaluationBody;
  const auth = getAuthContext(req);

  const result = await evaluationsService.startEvaluation(auth.userId, auth.role, body);
  ok(res, result, 201);
};

export const getEvaluationBySubmission = async (req: Request, res: Response): Promise<void> => {
  const submissionId = (req.validated?.params ?? req.params) as { submissionId: string };
  const auth = getLooseAuthContext(req);

  const result = await evaluationsService.getEvaluationBySubmissionId(submissionId.submissionId, auth);
  ok(res, result);
};

export const getQuestions = async (req: Request, res: Response): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as { evaluationId: string };
  const auth = getLooseAuthContext(req);

  const questions = await evaluationsService.listQuestions(params.evaluationId, auth);
  ok(res, questions);
};

export const submitAnswers = async (req: Request, res: Response): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as { evaluationId: string };
  const body = (req.validated?.body ?? req.body) as SubmitAnswersBody;
  const auth = getAuthContext(req);

  const result = await evaluationsService.submitAnswers(params.evaluationId, auth, body);
  ok(res, result);
};

export const finalizeEvaluation = async (req: Request, res: Response): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as { evaluationId: string };
  const auth = getAuthContext(req);

  const evaluation = await evaluationsService.finalize(params.evaluationId, auth);
  ok(res, evaluation);
};

export const generateQuestions = async (req: Request, res: Response): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as { evaluationId: string };
  const body = (req.validated?.body ?? req.body) as GenerateQuestionsBody;
  const auth = getAuthContext(req);

  const questions = await evaluationsService.generateQuestions(params.evaluationId, auth, body);
  ok(res, questions);
};

export const scoreAnswers = async (req: Request, res: Response): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as { evaluationId: string };
  const body = (req.validated?.body ?? req.body) as ScoreAnswersBody;
  const auth = getAuthContext(req);

  const evaluation = await evaluationsService.scoreAnswers(params.evaluationId, auth, body);
  ok(res, evaluation);
};