import { z } from 'zod';

const submissionAssetSchema = z.object({
  kind: z.enum(['FILE', 'LINK', 'SCREENSHOT']),
  url: z.string().min(1).max(2000),
  filename: z.string().max(500).optional(),
  mimeType: z.string().max(200).optional(),
  sizeBytes: z.number().int().nonnegative().optional()
});

export const createSubmissionBodySchema = z.object({
  taskId: z.string().uuid(),
  repoUrl: z.string().url().max(2000).optional().or(z.literal('')),
  explanation: z.string().max(10000).optional(),
  startedAt: z.coerce.date().optional(),
  assets: z.array(submissionAssetSchema).max(20).optional()
});

export const submissionIdParamsSchema = z.object({
  submissionId: z.string().uuid()
});

export type CreateSubmissionBody = z.infer<typeof createSubmissionBodySchema>;
export type SubmissionAssetInput = z.infer<typeof submissionAssetSchema>;
