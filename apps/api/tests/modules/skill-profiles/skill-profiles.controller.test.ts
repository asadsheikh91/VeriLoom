import { describe, expect, it, vi } from 'vitest';

import {
  refreshMySkillProfileForTrack,
  listMySkillProfiles,
  getMySkillProfileForTrack,
  adminRefreshSkillProfileForUserTrack
} from '../../../src/modules/skill-profiles/skill-profiles.controller';
import { skillProfilesService } from '../../../src/modules/skill-profiles/skill-profiles.service';

vi.mock('../../../src/modules/skill-profiles/skill-profiles.service', () => {
  return {
    skillProfilesService: {
      refreshForUserAndTrack: vi.fn(),
      listMySkillProfiles: vi.fn(),
      getMySkillProfileForTrack: vi.fn(),
      refreshForAdmin: vi.fn()
    }
  };
});

const createMockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('skill-profiles.controller', () => {
  const reqBase: any = {
    localAuth: { userId: 'u1', clerkUserId: 'c1', role: 'INDIVIDUAL', roleResolved: true }
  };

  it('refreshMySkillProfileForTrack uses req.validated.params and returns 201', async () => {
    const res = createMockRes();
    const mockResult = { profile: { id: 'p1' }, metrics: { completedTaskCount: 1, averageScore: null, lastEvaluatedAt: null, verifiedLevel: 'UNVERIFIED' } };
    (skillProfilesService.refreshForUserAndTrack as any).mockResolvedValue(mockResult);

    const req: any = {
      ...reqBase,
      validated: { params: { trackId: '11111111-1111-1111-1111-111111111111' } }
    };

    await refreshMySkillProfileForTrack(req, res);

    expect(skillProfilesService.refreshForUserAndTrack).toHaveBeenCalledWith(
      'u1',
      req.validated.params.trackId
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: mockResult });
  });

  it('refreshMySkillProfileForTrack falls back to req.params when req.validated is missing', async () => {
    const res = createMockRes();
    const mockResult = { profile: { id: 'p2' }, metrics: { completedTaskCount: 0, averageScore: null, lastEvaluatedAt: null, verifiedLevel: 'UNVERIFIED' } };
    (skillProfilesService.refreshForUserAndTrack as any).mockResolvedValue(mockResult);

    const req: any = {
      ...reqBase,
      params: { trackId: '22222222-2222-2222-2222-222222222222' }
    };

    await refreshMySkillProfileForTrack(req, res);
    expect(skillProfilesService.refreshForUserAndTrack).toHaveBeenCalledWith(
      'u1',
      '22222222-2222-2222-2222-222222222222'
    );
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('listMySkillProfiles calls service with local user id', async () => {
    const res = createMockRes();
    const mockResult = [{ id: 'p1' }];
    (skillProfilesService.listMySkillProfiles as any).mockResolvedValue(mockResult);

    const req: any = { ...reqBase };

    await listMySkillProfiles(req, res);
    expect(skillProfilesService.listMySkillProfiles).toHaveBeenCalledWith('u1');
    expect(res.json).toHaveBeenCalledWith({ success: true, data: mockResult });
  });

  it('getMySkillProfileForTrack uses req.validated.params', async () => {
    const res = createMockRes();
    const mockResult = { profile: { id: 'p3' }, metrics: { completedTaskCount: 1, averageScore: 2.5, lastEvaluatedAt: '2020-01-01T00:00:00.000Z', verifiedLevel: 'UNVERIFIED' } };
    (skillProfilesService.getMySkillProfileForTrack as any).mockResolvedValue(mockResult);

    const req: any = {
      ...reqBase,
      validated: { params: { trackId: '33333333-3333-3333-3333-333333333333' } }
    };

    await getMySkillProfileForTrack(req, res);
    expect(skillProfilesService.getMySkillProfileForTrack).toHaveBeenCalledWith(
      'u1',
      '33333333-3333-3333-3333-333333333333'
    );
    expect(res.json).toHaveBeenCalledWith({ success: true, data: mockResult });
  });

  it('adminRefreshSkillProfileForUserTrack uses req.validated.params and returns 201', async () => {
    const res = createMockRes();
    const mockResult = { profile: { id: 'p4' }, metrics: { completedTaskCount: 1, averageScore: null, lastEvaluatedAt: null, verifiedLevel: 'UNVERIFIED' } };
    (skillProfilesService.refreshForAdmin as any).mockResolvedValue(mockResult);

    const req: any = {
      localAuth: {
        userId: 'admin1',
        clerkUserId: 'c_admin',
        role: 'ADMIN',
        roleResolved: true
      },
      validated: { params: { userId: 'candidate1', trackId: '44444444-4444-4444-4444-444444444444' } }
    };

    await adminRefreshSkillProfileForUserTrack(req, res);
    expect(skillProfilesService.refreshForAdmin).toHaveBeenCalledWith(
      'ADMIN',
      'candidate1',
      '44444444-4444-4444-4444-444444444444'
    );
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: mockResult });
  });

  it('adminRefreshSkillProfileForUserTrack falls back to req.params when req.validated is missing', async () => {
    const res = createMockRes();
    const mockResult = { profile: { id: 'p5' }, metrics: { completedTaskCount: 1, averageScore: null, lastEvaluatedAt: null, verifiedLevel: 'UNVERIFIED' } };
    (skillProfilesService.refreshForAdmin as any).mockResolvedValue(mockResult);

    const req: any = {
      localAuth: {
        userId: 'admin1',
        clerkUserId: 'c_admin',
        role: 'ADMIN',
        roleResolved: true
      },
      params: { userId: 'candidate2', trackId: '55555555-5555-5555-5555-555555555555' }
    };

    await adminRefreshSkillProfileForUserTrack(req, res);
    expect(skillProfilesService.refreshForAdmin).toHaveBeenCalledWith(
      'ADMIN',
      'candidate2',
      '55555555-5555-5555-5555-555555555555'
    );
  });

  it('propagates service errors (refreshMySkillProfileForTrack)', async () => {
    const res = createMockRes();
    (skillProfilesService.refreshForUserAndTrack as any).mockRejectedValue(new Error('svc down'));

    const req: any = {
      ...reqBase,
      validated: { params: { trackId: '66666666-6666-6666-6666-666666666666' } }
    };

    await expect(refreshMySkillProfileForTrack(req, res)).rejects.toThrow('svc down');
  });
});

