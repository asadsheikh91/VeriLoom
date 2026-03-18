import { z } from 'zod';
export const startTaskSchema = z.object({
    taskId: z.string().uuid()
});
