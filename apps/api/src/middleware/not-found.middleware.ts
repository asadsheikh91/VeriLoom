import type { Request, Response } from 'express';
import { fail } from '../utils/responses';

export const notFoundMiddleware = (req: Request, res: Response) => {
  fail(res, 404, `Route not found: ${req.method} ${req.path}`, { code: 'NOT_FOUND' });
};

