import type { Express } from 'express';
import { validateRequest } from '../../middleware/validate-request.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { requireAuth } from '../../middleware/require-auth.middleware';
import { requireRole } from '../../middleware/require-role.middleware';
import { listTasks, getTaskById, createTask, updateTask } from './tasks.controller';
import {
  taskListQuerySchema,
  createTaskBodySchema,
  updateTaskBodySchema,
  taskIdParamsSchema
} from './tasks.validation';

export const registerTasksModuleRoutes = (app: Express) => {
  app.get(
    '/api/tasks',
    validateRequest({ query: taskListQuerySchema }),
    asyncHandler(listTasks)
  );
  app.get(
    '/api/tasks/:taskId',
    validateRequest({ params: taskIdParamsSchema }),
    asyncHandler(getTaskById)
  );

  app.post(
    '/api/tasks',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ body: createTaskBodySchema }),
    asyncHandler(createTask)
  );
  app.patch(
    '/api/tasks/:taskId',
    requireAuth,
    requireRole('ADMIN'),
    validateRequest({ params: taskIdParamsSchema, body: updateTaskBodySchema }),
    asyncHandler(updateTask)
  );
};
