import { describe, expect, it, vi } from 'vitest';

import { asyncHandler } from '../../src/utils/async-handler';

describe('asyncHandler', () => {
  it('calls next only on rejected promises', async () => {
    const next = vi.fn();

    const handler = asyncHandler(async (_req, _res) => {
      return;
    });

    await handler({} as any, {} as any, next);
    expect(next).not.toHaveBeenCalled();
  });

  it('passes thrown errors to next', async () => {
    const next = vi.fn();

    const error = new Error('boom');

    const handler = asyncHandler(async () => {
      throw error;
    });

    await handler({} as any, {} as any, next);
    expect(next).toHaveBeenCalledWith(error);
  });
});

