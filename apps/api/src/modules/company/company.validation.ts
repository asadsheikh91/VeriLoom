import { z } from 'zod';

const uuidArrayFromQuery = z.preprocess((v) => {
  if (Array.isArray(v)) return v;
  if (typeof v === 'string') {
    const s = v.trim();
    if (!s) return [];
    return s.split(',').map((x) => x.trim()).filter(Boolean);
  }
  return [];
}, z.array(z.string().uuid()).min(1).max(20));

export const listCandidatesQuerySchema = z.object({
  trackId: z.string().uuid().optional(),
  verifiedLevel: z.enum(['UNVERIFIED', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
  minScore: z
    .preprocess((v) => (v === undefined || v === null || v === '' ? undefined : Number(v)), z.number().min(0).max(100))
    .optional()
});

export const candidateUserIdParamsSchema = z.object({
  userId: z.string().uuid()
});

export const compareCandidatesQuerySchema = z.object({
  trackId: z.string().uuid(),
  userIds: uuidArrayFromQuery
});

const assessmentQuestionInlineSchema = z.object({
  order: z.number().int().min(1).max(20),
  questionText: z.string().min(10).max(5000),
  maxMarks: z.number().int().min(1).max(100),
  scoringCriteria: z.string().min(20).max(5000)
});

export const createCompanyJobBodySchema = z.object({
  title: z.string().min(1).max(200),
  trackId: z.string().uuid().optional(),
  location: z.string().max(200).optional().nullable(),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP']),
  workArrangement: z.enum(['REMOTE', 'ONSITE', 'HYBRID']).optional().default('ONSITE'),
  jobField: z.string().max(100).optional().nullable(),
  description: z.string().min(1).max(20_000),
  instructions: z.string().min(1).max(500_000),
  dueAt: z.string().datetime(),
  /** Optional: create assessment questions inline with the job posting. */
  assessmentQuestions: z
    .array(assessmentQuestionInlineSchema)
    .min(1)
    .max(20)
    .refine(
      (qs) => qs.reduce((sum, q) => sum + q.maxMarks, 0) === 100,
      'Assessment question marks must sum to exactly 100'
    )
    .optional()
});

export const companyJobIdParamsSchema = z.object({
  jobId: z.string().uuid()
});

export const updateCompanyJobBodySchema = z.object({
  status: z.enum(['ACTIVE', 'PAUSED', 'ARCHIVED'])
});

export const extendJobDeadlineBodySchema = z.object({
  dueAt: z.string().datetime()
});

export const jobApplicationIdParamsSchema = z.object({
  applicationId: z.string().uuid()
});

export const shortlistApplicationBodySchema = z.object({
  shortlisted: z.boolean()
});

export const listPublishedJobsQuerySchema = z.object({
  trackId: z.string().uuid().optional(),
  location: z.string().max(200).optional(),
  employmentType: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP']).optional(),
  workArrangement: z.enum(['REMOTE', 'ONSITE', 'HYBRID']).optional(),
  jobField: z.string().max(100).optional()
});

export const patchJobResponseBodySchema = z.object({
  text: z.string().max(50_000).optional().nullable(),
  repoUrl: z.string().url().max(500).optional().nullable(),
  submit: z.boolean().optional()
});

export const jobResponseFileParamsSchema = z.object({
  jobId: z.string().uuid(),
  fileId: z.string().uuid()
});

export const jobPostingAttachmentParamsSchema = z.object({
  jobId: z.string().uuid(),
  attachmentId: z.string().uuid()
});

export const jobFilePresignBodySchema = z.object({
  fileName: z.string().min(1).max(500),
  mimeType: z.string().min(1).max(200),
  sizeBytes: z.number().int().positive().max(10 * 1024 * 1024)
});

export const jobFileCompleteBodySchema = z.object({
  storageKey: z.string().min(1).max(600),
  fileName: z.string().min(1).max(500),
  mimeType: z.string().min(1).max(200),
  sizeBytes: z.number().int().positive().max(10 * 1024 * 1024)
});

export type ListCandidatesQuery = z.infer<typeof listCandidatesQuerySchema>;
export type CandidateUserIdParams = z.infer<typeof candidateUserIdParamsSchema>;
export type CompareCandidatesQuery = z.infer<typeof compareCandidatesQuerySchema>;

export type ShortlistApplicationBody = z.infer<typeof shortlistApplicationBodySchema>;
export type CreateCompanyJobBody = z.infer<typeof createCompanyJobBodySchema>;
export type CompanyJobIdParams = z.infer<typeof companyJobIdParamsSchema>;
export type UpdateCompanyJobBody = z.infer<typeof updateCompanyJobBodySchema>;
export type ListPublishedJobsQuery = z.infer<typeof listPublishedJobsQuerySchema>;
export type PatchJobResponseBody = z.infer<typeof patchJobResponseBodySchema>;
export type ExtendJobDeadlineBody = z.infer<typeof extendJobDeadlineBodySchema>;
