import { z } from 'zod';

export const taskSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
  trackId: z.string().uuid().nullable().optional(),
  estimatedDurationMinutes: z.number().int().positive()
});

export type TaskSchema = z.infer<typeof taskSchema>;

