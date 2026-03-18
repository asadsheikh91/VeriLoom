import { z } from 'zod';

const slugSchema = z.string().min(1).max(200).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/i, 'Slug must be alphanumeric with optional hyphens');

export const taskListQuerySchema = z.object({
  trackSlug: z.string().min(1).optional(),
  trackId: z.string().uuid().optional(),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional()
});

export const createTaskBodySchema = z.object({
  trackId: z.string().uuid(),
  title: z.string().min(1, 'title is required').max(500),
  slug: slugSchema,
  description: z.string().min(1, 'description is required').max(5000),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).default('BEGINNER'),
  instructions: z.string().min(1, 'instructions is required').max(20000),
  expectedOutput: z.string().max(5000).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).default('DRAFT')
});

export const updateTaskBodySchema = z.object({
  title: z.string().min(1).max(500).optional(),
  slug: slugSchema.optional(),
  description: z.string().min(1).max(5000).optional(),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional(),
  instructions: z.string().min(1).max(20000).optional(),
  expectedOutput: z.string().max(5000).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']).optional()
});

export const taskIdParamsSchema = z.object({
  taskId: z.string().uuid()
});

export type TaskListQuery = z.infer<typeof taskListQuerySchema>;
export type CreateTaskBody = z.infer<typeof createTaskBodySchema>;
export type UpdateTaskBody = z.infer<typeof updateTaskBodySchema>;
