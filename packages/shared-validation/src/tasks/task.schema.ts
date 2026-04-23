import { z } from 'zod';

const slugSchema = z
  .string()
  .min(1)
  .max(200)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, 'Slug must be alphanumeric with optional hyphens');

export const taskSchema = z.object({
  trackId: z.string().uuid(),
  title: z.string().min(1).max(500),
  slug: slugSchema,
  description: z.string().min(1).max(5000),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).default('BEGINNER'),
  instructions: z.string().min(1).max(20000),
  expectedOutput: z.string().max(5000).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT')
});

export type TaskSchema = z.infer<typeof taskSchema>;
