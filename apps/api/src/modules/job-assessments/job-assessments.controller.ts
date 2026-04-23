import type { Request, Response } from 'express';
import { ok } from '../../utils/responses';
import { requireLocalUserId } from '../../auth/request-access';
import { jobAssessmentsService } from './job-assessments.service';
import type {
  AssessmentQuestionBody,
  UpdateAssessmentQuestionBody
} from './job-assessments.validation';

export const listAssessmentQuestions = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const { jobId } = req.validated?.params ?? req.params;
  const result = await jobAssessmentsService.listQuestions(jobId as string, companyUserId);
  ok(res, result);
};

export const addAssessmentQuestion = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const { jobId } = req.validated?.params ?? req.params;
  const body = (req.validated?.body ?? req.body) as AssessmentQuestionBody;
  const result = await jobAssessmentsService.addQuestion(jobId as string, companyUserId, body);
  ok(res, result, 201);
};

export const updateAssessmentQuestion = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const { jobId, questionId } = req.validated?.params ?? req.params;
  const body = (req.validated?.body ?? req.body) as UpdateAssessmentQuestionBody;
  const result = await jobAssessmentsService.updateQuestion(
    jobId as string,
    questionId as string,
    companyUserId,
    body
  );
  ok(res, result);
};

export const deleteAssessmentQuestion = async (req: Request, res: Response): Promise<void> => {
  const companyUserId = requireLocalUserId(req);
  const { jobId, questionId } = req.validated?.params ?? req.params;
  const result = await jobAssessmentsService.deleteQuestion(
    jobId as string,
    questionId as string,
    companyUserId
  );
  ok(res, result);
};
