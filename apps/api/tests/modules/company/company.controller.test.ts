import { describe, expect, it, vi } from 'vitest';

import { listCandidates, getCandidateDetail, compareCandidates } from '../../../src/modules/company/company.controller';
import { companyService } from '../../../src/modules/company/company.service';

vi.mock('../../../src/modules/company/company.service', () => {
  return {
    companyService: {
      listCandidates: vi.fn(),
      getCandidateDetail: vi.fn(),
      compareCandidates: vi.fn()
    }
  };
});

const createMockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('company.controller', () => {
  it('listCandidates uses req.validated.query and calls service', async () => {
    const res = createMockRes();
    const mockResult = { candidates: [], count: 0 };
    (companyService.listCandidates as any).mockResolvedValue(mockResult);

    const req: any = {
      validated: { query: { trackId: 't1', verifiedLevel: 'UNVERIFIED', minScore: 0 } },
      query: { trackId: 'wrong', verifiedLevel: 'UNVERIFIED', minScore: 999 }
    };

    await listCandidates(req, res);

    expect(companyService.listCandidates).toHaveBeenCalledWith(req.validated.query);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: mockResult });
  });

  it('listCandidates falls back to req.query when req.validated.query is missing', async () => {
    const res = createMockRes();
    const mockResult = { candidates: [], count: 0 };
    (companyService.listCandidates as any).mockResolvedValue(mockResult);

    const req: any = {
      query: { trackId: 't1', verifiedLevel: 'UNVERIFIED', minScore: 0 }
    };

    await listCandidates(req, res);

    expect(companyService.listCandidates).toHaveBeenCalledWith(req.query);
  });

  it('getCandidateDetail extracts params from req.validated.params', async () => {
    const res = createMockRes();
    const mockResult = { candidate: null, skillProfiles: [], evaluatedSubmissionsSummary: null };
    (companyService.getCandidateDetail as any).mockResolvedValue(mockResult);

    const req: any = {
      validated: { params: { userId: 'u1' } },
      params: { userId: 'wrong' }
    };

    await getCandidateDetail(req, res);
    expect(companyService.getCandidateDetail).toHaveBeenCalledWith('u1');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: mockResult });
  });

  it('getCandidateDetail falls back to req.params when req.validated.params is missing', async () => {
    const res = createMockRes();
    const mockResult = { candidate: null, skillProfiles: [], evaluatedSubmissionsSummary: null };
    (companyService.getCandidateDetail as any).mockResolvedValue(mockResult);

    const req: any = {
      params: { userId: 'u2' }
    };

    await getCandidateDetail(req, res);
    expect(companyService.getCandidateDetail).toHaveBeenCalledWith('u2');
    expect(res.status).toHaveBeenCalledWith(200);
  });

  it('compareCandidates uses req.validated.query', async () => {
    const res = createMockRes();
    const mockResult = { track: { id: 't1' }, candidates: [] };
    (companyService.compareCandidates as any).mockResolvedValue(mockResult);

    const req: any = {
      validated: { query: { trackId: 't1', userIds: ['u1'], } },
      query: { trackId: 'wrong', userIds: ['uX'] }
    };

    await compareCandidates(req, res);
    expect(companyService.compareCandidates).toHaveBeenCalledWith(req.validated.query);
  });

  it('compareCandidates falls back to req.query when req.validated.query is missing', async () => {
    const res = createMockRes();
    const mockResult = { track: { id: 't1' }, candidates: [] };
    (companyService.compareCandidates as any).mockResolvedValue(mockResult);

    const req: any = {
      query: { trackId: 't1', userIds: ['u1'] }
    };

    await compareCandidates(req, res);
    expect(companyService.compareCandidates).toHaveBeenCalledWith(req.query);
  });

  it('propagates service errors (getCandidateDetail)', async () => {
    const res = createMockRes();
    (companyService.getCandidateDetail as any).mockRejectedValue(new Error('svc failed'));

    const req: any = { validated: { params: { userId: 'u1' } } };
    await expect(getCandidateDetail(req, res)).rejects.toThrow('svc failed');
  });
});

