import { describe, expect, it, vi } from 'vitest';

import { meController } from '../../../src/modules/auth/auth.controller';
import { authService } from '../../../src/modules/auth/auth.service';

vi.mock('../../../src/modules/auth/auth.service', () => {
  return {
    authService: {
      getUserById: vi.fn()
    }
  };
});

const createMockRes = () => {
  const res: Record<string, unknown> = {};
  (res as { status: ReturnType<typeof vi.fn> }).status = vi.fn().mockReturnValue(res);
  (res as { json: ReturnType<typeof vi.fn> }).json = vi.fn().mockReturnValue(res);
  return res as { status: ReturnType<typeof vi.fn>; json: ReturnType<typeof vi.fn> };
};

describe('auth.controller', () => {
  it('meController returns 401 when req.localAuth.userId is missing', async () => {
    const res = createMockRes();

    const req: Record<string, unknown> = {};
    await meController(req as never, res as never);

    expect(authService.getUserById).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: { message: 'Unauthorized', code: 'UNAUTHORIZED', details: undefined }
    });
  });

  it('meController returns 404 when user is not found', async () => {
    const res = createMockRes();
    (authService.getUserById as ReturnType<typeof vi.fn>).mockResolvedValue(null);

    const req = { localAuth: { userId: 'missing', clerkUserId: 'c_missing', role: 'INDIVIDUAL' } };
    await meController(req as never, res as never);

    expect(authService.getUserById).toHaveBeenCalledWith('missing');
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      error: { message: 'User not found', code: 'USER_NOT_FOUND', details: undefined }
    });
  });

  it('meController returns the user when found', async () => {
    const res = createMockRes();

    const mockUser = { id: 'u1', role: 'INDIVIDUAL' };
    (authService.getUserById as ReturnType<typeof vi.fn>).mockResolvedValue(mockUser);

    const req = { localAuth: { userId: 'u1', clerkUserId: 'c1', role: 'INDIVIDUAL' } };
    await meController(req as never, res as never);

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: mockUser });
  });
});
