import type { Request, Response } from 'express';
import { ok } from '../../utils/responses';
import { submissionsService } from './submissions.service';
import type { CreateSubmissionBody } from './submissions.validation';
import { requireLocalUserId, requireUserAndRole } from '../../auth/request-access';

export const createSubmission = async (req: Request, res: Response): Promise<void> => {
  const { userId, role } = requireUserAndRole(req);
  const body = (req.validated?.body ?? req.body) as CreateSubmissionBody;
  const submission = await submissionsService.createSubmission(userId, role, body);
  ok(res, submission, 201);
};

export const listMySubmissions = async (req: Request, res: Response): Promise<void> => {
  const userId = requireLocalUserId(req);
  const submissions = await submissionsService.listMySubmissions(userId);
  ok(res, submissions);
};

export const getMySubmissionById = async (req: Request, res: Response): Promise<void> => {
  const { userId, role } = requireUserAndRole(req);
  const params = (req.validated?.params ?? req.params) as { submissionId: string };
  const submission = await submissionsService.getMySubmissionById(
    userId,
    params.submissionId,
    role
  );
  ok(res, submission);
};

export const submitSubmission = async (req: Request, res: Response): Promise<void> => {
  const { userId, role } = requireUserAndRole(req);
  const params = (req.validated?.params ?? req.params) as { submissionId: string };
  const submission = await submissionsService.submitSubmission(
    userId,
    params.submissionId,
    role
  );
  ok(res, submission);
};
