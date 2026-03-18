import { z } from 'zod';

export const createSubmissionSchema = z.object({
  taskId: z.string().uuid(),
  repositoryUrl: z.string().url().optional(),
  attachments: z.array(z.string()).default([]),
  explanation: z.string().min(10)
});

export type CreateSubmissionSchema = z.infer<typeof createSubmissionSchema>;

