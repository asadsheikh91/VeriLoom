import { describe, expect, it, vi } from 'vitest';
import type { NextFunction, Request, Response } from 'express';
import { ZodError, z } from 'zod';

import { errorMiddleware } from '../../src/middleware/error.middleware';
import { ApiError } from '../../src/errors/ApiError';

const createMockRes = () => {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn()
  } as unknown as Response;
};

describe('errorMiddleware', () => {
  it('maps ZodError to 400 VALIDATION_ERROR', () => {
    const err = (() => {
      const schema = z.object({ email: z.string().email() });
      try {
        schema.parse({ email: 'not-an-email' });
      } catch (e) {
        return e;
      }
      return undefined;
    })();

    expect(err).toBeInstanceOf(ZodError);

    const res = createMockRes();
    const next = vi.fn() as unknown as NextFunction;

    errorMiddleware(err as unknown, {} as Request, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'VALIDATION_ERROR',
          message: 'Validation error',
          details: expect.any(Array)
        })
      })
    );
  });

  it('maps ApiError to its statusCode/code/details', () => {
    const res = createMockRes();
    const next = vi.fn() as unknown as NextFunction;

    const err = new ApiError('Nope', 418, { code: 'TEAPOT', details: { x: 1 } });
    errorMiddleware(err, {} as Request, res, next);

    expect(res.status).toHaveBeenCalledWith(418);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'TEAPOT',
          message: 'Nope',
          details: { x: 1 }
        })
      })
    );
  });

  it('maps generic Error to 500 INTERNAL_SERVER_ERROR', () => {
    const res = createMockRes();
    const next = vi.fn() as unknown as NextFunction;

    errorMiddleware(new Error('boom'), {} as Request, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Internal server error'
        })
      })
    );
  });

  it('maps unknown non-Error to 500 INTERNAL_SERVER_ERROR', () => {
    const res = createMockRes();
    const next = vi.fn() as unknown as NextFunction;

    errorMiddleware(12345, {} as Request, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Internal server error'
        })
      })
    );
  });
});

