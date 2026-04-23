import type { Express } from 'express';
import { validateRequest } from '../../middleware/validate-request.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { requireAuth } from '../../middleware/require-auth.middleware';
import { requireRole } from '../../middleware/require-role.middleware';
import {
  addAssessmentQuestion,
  deleteAssessmentQuestion,
  listAssessmentQuestions,
  updateAssessmentQuestion
} from './job-assessments.controller';
import {
  assessmentQuestionBodySchema,
  assessmentQuestionParamsSchema,
  jobAssessmentParamsSchema,
  updateAssessmentQuestionBodySchema
} from './job-assessments.validation';

export const registerJobAssessmentsRoutes = (app: Express) => {
  // Company manages assessment questions for their job postings
  app.get(
    '/api/company/jobs/:jobId/assessment-questions',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ params: jobAssessmentParamsSchema }),
    asyncHandler(listAssessmentQuestions)
  );

  app.post(
    '/api/company/jobs/:jobId/assessment-questions',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({
      params: jobAssessmentParamsSchema,
      body: assessmentQuestionBodySchema
    }),
    asyncHandler(addAssessmentQuestion)
  );

  app.patch(
    '/api/company/jobs/:jobId/assessment-questions/:questionId',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({
      params: assessmentQuestionParamsSchema,
      body: updateAssessmentQuestionBodySchema
    }),
    asyncHandler(updateAssessmentQuestion)
  );

  app.delete(
    '/api/company/jobs/:jobId/assessment-questions/:questionId',
    requireAuth,
    requireRole('COMPANY'),
    validateRequest({ params: assessmentQuestionParamsSchema }),
    asyncHandler(deleteAssessmentQuestion)
  );
};
