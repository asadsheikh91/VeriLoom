import type { UserRole } from '@prisma/client';
import type { Request, Response } from 'express';
import { ok, fail } from '../../utils/responses';
import { submissionsService } from './submissions.service';
import type { CreateSubmissionBody } from './submissions.validation';

type AuthReq = Request & { auth?: { userId: string; role: UserRole } };
type ValidatedReq = Request & {
  auth?: { userId: string; role: UserRole };
  validated?: { body?: unknown; params?: unknown };
};

export const createSubmission = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const body = (req.validated?.body ?? req.body) as CreateSubmissionBody;
  const submission = await submissionsService.createSubmission(auth.userId, auth.role, body);
  ok(res, submission, 201);
};

export const listMySubmissions = async (req: AuthReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const submissions = await submissionsService.listMySubmissions(auth.userId);
  ok(res, submissions);
};

export const getMySubmissionById = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const params = (req.validated?.params ?? req.params) as { submissionId: string };
  const submission = await submissionsService.getMySubmissionById(
    auth.userId,
    params.submissionId,
    auth.role
  );
  ok(res, submission);
};

export const submitSubmission = async (req: ValidatedReq, res: Response) => {
  const auth = req.auth;
  if (!auth?.userId || !auth?.role) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }
  const params = (req.validated?.params ?? req.params) as { submissionId: string };
  const submission = await submissionsService.submitSubmission(
    auth.userId,
    params.submissionId,
    auth.role
  );
  ok(res, submission);
};
