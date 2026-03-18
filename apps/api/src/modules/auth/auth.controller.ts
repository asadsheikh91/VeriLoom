import type { Request, Response } from 'express';
import { authService } from './auth.service';
import { ok, fail } from '../../utils/responses';
import type { AuthUser, AuthTokens } from './auth.types';

type AuthResult = { user: AuthUser; tokens: AuthTokens };
type ValidatedReq = Request & { validated?: { body?: unknown } };

export const registerController = async (req: Request, res: Response) => {
  const body = (req as Request & { validated?: { body?: unknown } }).validated?.body ?? req.body;
  const { email, password, role } = body as {
    email: string;
    password: string;
    role: 'INDIVIDUAL' | 'COMPANY';
  };

  const result: AuthResult = await authService.register({
    email,
    password,
    role
  });

  ok(res, result, 201);
};

export const loginController = async (req: Request, res: Response) => {
  const body = (req as ValidatedReq).validated?.body ?? req.body;
  const { email, password } = body as { email: string; password: string };

  const result: AuthResult = await authService.login({
    email,
    password
  });

  ok(res, result);
};

export const meController = async (req: Request, res: Response) => {
  const auth = (req as Request & { auth?: { userId: string } }).auth;
  const userId = auth?.userId;

  if (!userId) {
    fail(res, 401, 'Unauthorized', { code: 'UNAUTHORIZED' });
    return;
  }

  const user = await authService.getUserById(userId);
  if (!user) {
    fail(res, 404, 'User not found', { code: 'USER_NOT_FOUND' });
    return;
  }
  ok(res, user);
};

