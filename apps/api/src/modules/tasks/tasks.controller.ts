import type { UserRole } from '@prisma/client';
import type { Request, Response } from 'express';
import { ok } from '../../utils/responses';
import { tasksService } from './tasks.service';
import type { CreateTaskBody, TaskListQuery, UpdateTaskBody } from './tasks.validation';

type ValidatedReq = Request & {
  auth?: { userId: string; role: UserRole };
  validated?: { body?: unknown; params?: unknown; query?: unknown };
};

export const listTasks = async (req: ValidatedReq, res: Response) => {
  const query = (req.validated?.query ?? req.query) as TaskListQuery;
  const role = req.auth?.role;
  const tasks = await tasksService.listTasks(role, query);
  ok(res, tasks);
};

export const getTaskById = async (req: ValidatedReq, res: Response) => {
  const params = (req.validated?.params ?? req.params) as { taskId: string };
  const role = req.auth?.role;
  const task = await tasksService.getTaskById(params.taskId, role);
  ok(res, task);
};

export const createTask = async (req: ValidatedReq, res: Response) => {
  const body = (req.validated?.body ?? req.body) as CreateTaskBody;
  const task = await tasksService.createTask(body);
  ok(res, task, 201);
};

export const updateTask = async (req: ValidatedReq, res: Response) => {
  const params = (req.validated?.params ?? req.params) as { taskId: string };
  const body = (req.validated?.body ?? req.body) as UpdateTaskBody;
  const task = await tasksService.updateTask(params.taskId, body);
  ok(res, task);
};
