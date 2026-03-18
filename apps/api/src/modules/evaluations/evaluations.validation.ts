import { z } from 'zod';

export const startEvaluationBodySchema = z.object({
  submissionId: z.string().uuid(),
  windowMinutes: z.number().int().min(1).max(7 * 24 * 60).default(60),
  questions: z
    .array(
      z.object({
        order: z.number().int().min(1).max(100),
        prompt: z.string().min(1).max(5000)
      })
    )
    .max(50)
    .optional()
});

export const submissionIdParamsSchema = z.object({
  submissionId: z.string().uuid()
});

export const evaluationIdParamsSchema = z.object({
  evaluationId: z.string().uuid()
});

export const generateQuestionsBodySchema = z.object({
  questionCount: z.number().int().min(1).max(20).default(6),
  overwrite: z.boolean().optional()
});

export const submitAnswersBodySchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid(),
        answer: z.string().min(1).max(20000)
      })
    )
    .min(1)
    .max(50)
});

export const scoreAnswersBodySchema = z.object({
  submissionWeight: z.number().min(0).max(1).default(0.6),
  answersWeight: z.number().min(0).max(1).default(0.4)
});

export type StartEvaluationBody = z.infer<typeof startEvaluationBodySchema>;
export type GenerateQuestionsBody = z.infer<typeof generateQuestionsBodySchema>;
export type SubmitAnswersBody = z.infer<typeof submitAnswersBodySchema>;
export type ScoreAnswersBody = z.infer<typeof scoreAnswersBodySchema>;

