import type { Express } from 'express';
import { validateRequest } from '../../middleware/validate-request.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { requireAuth } from '../../middleware/require-auth.middleware';
import { requireRole } from '../../middleware/require-role.middleware';
import {
  startEvaluation,
  getEvaluationBySubmission,
  getQuestions,
  submitAnswers,
  finalizeEvaluation,
  generateQuestions,
  scoreAnswers
} from './evaluations.controller';
import {
  startEvaluationBodySchema,
  submissionIdParamsSchema,
  evaluationIdParamsSchema,
  submitAnswersBodySchema,
  generateQuestionsBodySchema,
  scoreAnswersBodySchema
} from './evaluations.validation';

export const registerEvaluationsModuleRoutes = (app: Express) => {
  app.post(
    '/api/evaluations',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ body: startEvaluationBodySchema }),
    asyncHandler(startEvaluation)
  );

  app.get(
    '/api/evaluations/submission/:submissionId',
    requireAuth,
    validateRequest({ params: submissionIdParamsSchema }),
    asyncHandler(getEvaluationBySubmission)
  );

  app.get(
    '/api/evaluations/:evaluationId/questions',
    requireAuth,
    validateRequest({ params: evaluationIdParamsSchema }),
    asyncHandler(getQuestions)
  );

  app.post(
    '/api/evaluations/:evaluationId/questions/generate',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: evaluationIdParamsSchema, body: generateQuestionsBodySchema }),
    asyncHandler(generateQuestions)
  );

  app.post(
    '/api/evaluations/:evaluationId/answers',
    requireAuth,
    requireRole('INDIVIDUAL'),
    validateRequest({ params: evaluationIdParamsSchema, body: submitAnswersBodySchema }),
    asyncHandler(submitAnswers)
  );

  app.post(
    '/api/evaluations/:evaluationId/score-answers',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: evaluationIdParamsSchema, body: scoreAnswersBodySchema }),
    asyncHandler(scoreAnswers)
  );

  app.post(
    '/api/evaluations/:evaluationId/finalize',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: evaluationIdParamsSchema }),
    asyncHandler(finalizeEvaluation)
  );
};

