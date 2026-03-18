import type { Response } from 'express';
import type { ApiErrorResponse, ApiSuccessResponse } from '../contracts/api-response';

export const ok = <T>(res: Response, data: T, status = 200): Response<ApiSuccessResponse<T>> => {
  return res.status(status).json({ success: true, data });
};

export const fail = (
  res: Response,
  status: number,
  message: string,
  opts?: { code?: string; details?: unknown }
): Response<ApiErrorResponse> => {
  return res.status(status).json({
    success: false,
    error: {
      message,
      code: opts?.code,
      details: opts?.details
    }
  });
};

