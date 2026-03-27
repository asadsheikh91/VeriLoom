import { describe, expect, it, vi } from 'vitest';

import {
  startEvaluation,
  getEvaluationBySubmission,
  getQuestions,
  submitAnswers,
  finalizeEvaluation,
  generateQuestions,
  scoreAnswers
} from '../../../src/modules/evaluations/evaluations.controller';
import { evaluationsService } from '../../../src/modules/evaluations/evaluations.service';

vi.mock('../../../src/modules/evaluations/evaluations.service', () => {
  return {
    evaluationsService: {
      startEvaluation: vi.fn(),
      getEvaluationBySubmissionId: vi.fn(),
      listQuestions: vi.fn(),
      submitAnswers: vi.fn(),
      finalize: vi.fn(),
      generateQuestions: vi.fn(),
      scoreAnswers: vi.fn()
    }
  };
});

const createMockRes = () => {
  const res: any = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  return res;
};

describe('evaluations.controller', () => {
  const localAuth = { userId: 'u1', clerkUserId: 'c1', role: 'ADMIN' as const, roleResolved: true };

  it('startEvaluation uses req.validated.body and responds 201', async () => {
    const res = createMockRes();
    const mockResult = { evaluation: { id: 'e1' }, questions: [] };
    (evaluationsService.startEvaluation as any).mockResolvedValue(mockResult);

    const req: any = {
      localAuth,
      validated: { body: { submissionId: 's1', questions: [], windowMinutes: 10 } }
    };

    await startEvaluation(req, res);

    expect(evaluationsService.startEvaluation).toHaveBeenCalledWith('u1', 'ADMIN', req.validated.body);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: mockResult });
  });

  it('getEvaluationBySubmission uses req.validated.params and responds 200', async () => {
    const res = createMockRes();
    const mockResult = { evaluation: { id: 'e1' }, questions: [] };
    (evaluationsService.getEvaluationBySubmissionId as any).mockResolvedValue(mockResult);

    const req: any = {
      localAuth,
      validated: { params: { submissionId: 'sub1' } }
    };

    await getEvaluationBySubmission(req, res);

    expect(evaluationsService.getEvaluationBySubmissionId).toHaveBeenCalledWith('sub1', { userId: 'u1', role: 'ADMIN' });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: mockResult });
  });

  it('getQuestions uses req.validated.params and responds 200', async () => {
    const res = createMockRes();
    const mockResult = [{ id: 'q1' }];
    (evaluationsService.listQuestions as any).mockResolvedValue(mockResult);

    const req: any = {
      localAuth,
      validated: { params: { evaluationId: 'e1' } }
    };

    await getQuestions(req, res);

    expect(evaluationsService.listQuestions).toHaveBeenCalledWith('e1', { userId: 'u1', role: 'ADMIN' });
    expect(res.json).toHaveBeenCalledWith({ success: true, data: mockResult });
  });

  it('submitAnswers uses req.validated.body/params and responds 200', async () => {
    const res = createMockRes();
    (evaluationsService.submitAnswers as any).mockResolvedValue({ success: true });

    const req: any = {
      localAuth,
      validated: { params: { evaluationId: 'e1' }, body: { answers: [] } }
    };

    await submitAnswers(req, res);

    expect(evaluationsService.submitAnswers).toHaveBeenCalledWith('e1', { userId: 'u1', role: 'ADMIN' }, req.validated.body);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: { success: true } });
  });

  it('finalizeEvaluation uses req.validated.params and responds 200', async () => {
    const res = createMockRes();
    const mockResult = { id: 'e1' };
    (evaluationsService.finalize as any).mockResolvedValue(mockResult);

    const req: any = {
      localAuth,
      validated: { params: { evaluationId: 'e1' } }
    };

    await finalizeEvaluation(req, res);

    expect(evaluationsService.finalize).toHaveBeenCalledWith('e1', { userId: 'u1', role: 'ADMIN' });
    expect(res.json).toHaveBeenCalledWith({ success: true, data: mockResult });
  });

  it('generateQuestions uses req.validated.body/params and responds 200', async () => {
    const res = createMockRes();
    const mockResult = [{ id: 'q1' }];
    (evaluationsService.generateQuestions as any).mockResolvedValue(mockResult);

    const req: any = {
      localAuth,
      validated: { params: { evaluationId: 'e1' }, body: { questionCount: 2, overwrite: true } }
    };

    await generateQuestions(req, res);

    expect(evaluationsService.generateQuestions).toHaveBeenCalledWith('e1', { userId: 'u1', role: 'ADMIN' }, req.validated.body);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: mockResult });
  });

  it('scoreAnswers uses req.validated.body/params and responds 200', async () => {
    const res = createMockRes();
    const mockResult = { id: 'e1' };
    (evaluationsService.scoreAnswers as any).mockResolvedValue(mockResult);

    const req: any = {
      localAuth,
      validated: { params: { evaluationId: 'e1' }, body: { answersWeight: 1, submissionWeight: 1, overwrite: false, answers: [] } }
    };

    await scoreAnswers(req, res);

    expect(evaluationsService.scoreAnswers).toHaveBeenCalledWith('e1', { userId: 'u1', role: 'ADMIN' }, req.validated.body);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: mockResult });
  });

  it('submitAnswers falls back to req.body/req.params when req.validated is missing', async () => {
    const res = createMockRes();
    (evaluationsService.submitAnswers as any).mockResolvedValue({ success: true });

    const req: any = {
      localAuth,
      params: { evaluationId: 'e1' },
      body: { answers: [] }
    };

    await submitAnswers(req, res);

    expect(evaluationsService.submitAnswers).toHaveBeenCalledWith('e1', { userId: 'u1', role: 'ADMIN' }, req.body);
  });

  it('generateQuestions falls back to req.body/req.params when req.validated is missing', async () => {
    const res = createMockRes();
    const mockResult = [{ id: 'q1' }];
    (evaluationsService.generateQuestions as any).mockResolvedValue(mockResult);

    const req: any = {
      localAuth,
      params: { evaluationId: 'e1' },
      body: { questionCount: 2, overwrite: false }
    };

    await generateQuestions(req, res);

    expect(evaluationsService.generateQuestions).toHaveBeenCalledWith('e1', { userId: 'u1', role: 'ADMIN' }, req.body);
  });

  it('scoreAnswers falls back to req.body/req.params when req.validated is missing', async () => {
    const res = createMockRes();
    const mockResult = { id: 'e1' };
    (evaluationsService.scoreAnswers as any).mockResolvedValue(mockResult);

    const req: any = {
      localAuth,
      params: { evaluationId: 'e1' },
      body: { answersWeight: 1, submissionWeight: 1, overwrite: false, answers: [] }
    };

    await scoreAnswers(req, res);

    expect(evaluationsService.scoreAnswers).toHaveBeenCalledWith('e1', { userId: 'u1', role: 'ADMIN' }, req.body);
  });

  it('propagates service errors (startEvaluation)', async () => {
    const res = createMockRes();
    (evaluationsService.startEvaluation as any).mockRejectedValue(new Error('svc failed'));

    const req: any = {
      localAuth,
      validated: { body: { submissionId: 's1', questions: [], windowMinutes: 10 } }
    };

    await expect(startEvaluation(req, res)).rejects.toThrow('svc failed');
  });
});

