import { z } from 'zod';

export const assessmentQuestionBodySchema = z.object({
  order: z.number().int().min(1).max(20),
  questionText: z.string().min(10, 'Question must be at least 10 characters').max(5000),
  maxMarks: z.number().int().min(1).max(100),
  scoringCriteria: z
    .string()
    .min(20, 'Scoring criteria must be at least 20 characters — be specific')
    .max(5000)
});

export const updateAssessmentQuestionBodySchema = assessmentQuestionBodySchema.partial();

export const assessmentQuestionParamsSchema = z.object({
  jobId: z.string().uuid(),
  questionId: z.string().uuid()
});

export const jobAssessmentParamsSchema = z.object({
  jobId: z.string().uuid()
});

/** Used when creating a job posting with questions inline. */
export const assessmentQuestionsArraySchema = z
  .array(assessmentQuestionBodySchema)
  .min(1, 'At least one assessment question is required')
  .max(20, 'Maximum 20 assessment questions per job posting')
  .refine(
    (qs) => qs.reduce((sum, q) => sum + q.maxMarks, 0) === 100,
    'All question maxMarks must sum to exactly 100'
  )
  .refine(
    (qs) => new Set(qs.map((q) => q.order)).size === qs.length,
    'Question order values must be unique'
  );

export type AssessmentQuestionBody = z.infer<typeof assessmentQuestionBodySchema>;
export type UpdateAssessmentQuestionBody = z.infer<typeof updateAssessmentQuestionBodySchema>;
export type AssessmentQuestionsArray = z.infer<typeof assessmentQuestionsArraySchema>;
