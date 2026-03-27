import type { Request, Response } from 'express';
import { ok } from '../../utils/responses';
import { tasksService } from './tasks.service';
import type { CreateTaskBody, TaskListQuery, UpdateTaskBody } from './tasks.validation';

export const listTasks = async (req: Request, res: Response): Promise<void> => {
  const query = (req.validated?.query ?? req.query) as TaskListQuery;
  const role = req.localAuth?.role;
  const tasks = await tasksService.listTasks(role, query);
  ok(res, tasks);
};

export const getTaskById = async (req: Request, res: Response): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as { taskId: string };
  const role = req.localAuth?.role;
  const task = await tasksService.getTaskById(params.taskId, role);
  ok(res, task);
};

export const createTask = async (req: Request, res: Response): Promise<void> => {
  const body = (req.validated?.body ?? req.body) as CreateTaskBody;
  const task = await tasksService.createTask(body);
  ok(res, task, 201);
};

export const updateTask = async (req: Request, res: Response): Promise<void> => {
  const params = (req.validated?.params ?? req.params) as { taskId: string };
  const body = (req.validated?.body ?? req.body) as UpdateTaskBody;
  const task = await tasksService.updateTask(params.taskId, body);
  ok(res, task);
};
