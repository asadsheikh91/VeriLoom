'use client';

import { useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';
import Link from 'next/link';

type AdminEvaluationDetailResponse = {
  evaluation: {
    id: string;
    submissionId: string;
    evaluatorId: string | null;
    status: 'PENDING' | 'COMPLETED';
    score: number | null;
    submissionScore: number | null;
    answersScore: number | null;
    feedbackSummary: string | null;
    createdAt: string;
    updatedAt: string;
  };
  submission: {
    id: string;
    status: string;
    repoUrl: string | null;
    explanation: string | null;
    user: { id: string; clerkUserId: string; username: string | null; role: string; individualProfile: null | { fullName: string | null; headline: string | null } };
    task: { id: string; title: string; trackId: string };
    assets: unknown[];
  };
  questions: Array<{
    id: string;
    order: number;
    prompt: string;
    answers: Array<{
      id: string;
      userId: string;
      score: number | null;
      feedback: string | null;
      createdAt: string;
      updatedAt: string;
    }>;
  }>;
};

export default function AdminEvaluationDetailPage({ params }: { params: { id: string } }) {
  const { token } = useAuth();
  const evaluationId = params.id;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AdminEvaluationDetailResponse | null>(null);

  // Pipeline controls
  const [questionCount, setQuestionCount] = useState<number>(6);
  const [overwriteQuestions, setOverwriteQuestions] = useState<boolean>(false);

  const [submissionWeight, setSubmissionWeight] = useState<number>(0.6);
  const [answersWeight, setAnswersWeight] = useState<number>(0.4);

  const loadDetail = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const body = await apiRequest<AdminEvaluationDetailResponse>(`/api/admin/evaluations/${evaluationId}`, { token });
      setData(body.data);
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.code ? `${maybeErr.code}: ${maybeErr.message}` : maybeErr.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, evaluationId]);

  const generateQuestions = async () => {
    if (!token) return;
    setError(null);
    try {
      await apiRequest<unknown>(`/api/evaluations/${evaluationId}/questions/generate`, {
        method: 'POST',
        token,
        body: { questionCount, ...(overwriteQuestions ? { overwrite: true } : {}) }
      });
      await loadDetail();
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.code ? `${maybeErr.code}: ${maybeErr.message}` : maybeErr.message);
    }
  };

  const scoreAnswers = async () => {
    if (!token) return;
    setError(null);
    try {
      await apiRequest<unknown>(`/api/evaluations/${evaluationId}/score-answers`, {
        method: 'POST',
        token,
        body: { submissionWeight, answersWeight }
      });
      await loadDetail();
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.code ? `${maybeErr.code}: ${maybeErr.message}` : maybeErr.message);
    }
  };

  const finalizeEvaluation = async () => {
    if (!token) return;
    setError(null);
    try {
      await apiRequest<unknown>(`/api/evaluations/${evaluationId}/finalize`, { method: 'POST', token });
      await loadDetail();
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.code ? `${maybeErr.code}: ${maybeErr.message}` : maybeErr.message);
    }
  };

  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <div>
        <div className="flex items-center gap-3">
          <Link href="/dashboard/admin/evaluations" className="text-sm underline">
            Back to evaluations
          </Link>
        </div>

        {loading && <p className="mt-4">Loading...</p>}
        {error && <p className="mt-4 text-red-600">{error}</p>}

        {data && !loading && (
          <div className="mt-6 space-y-4">
            <div className="border rounded p-4">
              <div className="font-semibold">Evaluation</div>
              <div className="text-sm text-fg-muted mt-2">Status: {data.evaluation.status}</div>
              <div className="text-sm text-fg-muted mt-1">
                Total score: {data.evaluation.score ?? '-'} • Submission score: {data.evaluation.submissionScore ?? '-'} • Answers score: {data.evaluation.answersScore ?? '-'}
              </div>
              {data.evaluation.feedbackSummary && (
                <div className="mt-2 text-sm text-fg">{data.evaluation.feedbackSummary}</div>
              )}
            </div>

            <div className="border rounded p-4">
              <div className="font-semibold">Submission</div>
              <div className="text-sm text-fg-muted mt-2">
                Candidate: {data.submission.user.individualProfile?.fullName ?? data.submission.user.username ?? data.submission.user.clerkUserId}
              </div>
              <div className="text-sm text-fg-muted mt-1">
                Task: {data.submission.task.title}
              </div>
              {data.submission.repoUrl && (
                <div className="text-sm text-fg mt-2 break-all">
                  Repo: {data.submission.repoUrl}
                </div>
              )}
            </div>

            <div className="border rounded p-4">
              <div className="font-semibold">Questions & answers</div>
              <div className="mt-3 space-y-4">
                {data.questions.length === 0 && <p className="text-sm text-fg-muted">No questions yet.</p>}
                {data.questions
                  .slice()
                  .sort((a, b) => a.order - b.order)
                  .map((q) => (
                    <div key={q.id} className="border rounded p-3">
                      <div className="text-sm font-medium">
                        {q.order}. {q.prompt}
                      </div>
                      <div className="text-sm text-fg mt-2">
                        Candidate answers: {q.answers.length}
                      </div>
                      {q.answers.map((a) => (
                        <div key={a.id} className="mt-2 text-xs text-fg-muted">
                          Score: {a.score ?? '-'} {a.feedback ? `• ${a.feedback}` : ''}
                        </div>
                      ))}
                    </div>
                  ))}
              </div>
            </div>

            <div className="border rounded p-4 space-y-4">
              <div className="font-semibold">Pipeline actions</div>

              <div className="space-y-2">
                <div className="text-sm font-medium">Generate questions</div>
                <div className="flex flex-wrap gap-4 items-end">
                  <div>
                    <label className="block text-sm font-medium" htmlFor="genQuestionCount">
                      questionCount
                    </label>
                    <input
                      id="genQuestionCount"
                      className="mt-1 border rounded px-3 py-2"
                      type="number"
                      min={1}
                      max={20}
                      value={questionCount}
                      onChange={(e) => setQuestionCount(Number(e.target.value))}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id="overwriteQuestions"
                      type="checkbox"
                      checked={overwriteQuestions}
                      onChange={(e) => setOverwriteQuestions(e.target.checked)}
                    />
                    <label htmlFor="overwriteQuestions" className="text-sm font-medium">
                      overwrite
                    </label>
                  </div>
                  <button type="button" onClick={() => void generateQuestions()} className="rounded px-4 py-2 bg-brand text-brand-fg text-sm">
                    Generate
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-sm font-medium">Score answers</div>
                <div className="flex flex-wrap gap-4 items-end">
                  <div>
                    <label className="block text-sm font-medium" htmlFor="subWeight">
                      submissionWeight
                    </label>
                    <input
                      id="subWeight"
                      className="mt-1 border rounded px-3 py-2"
                      type="number"
                      step={0.01}
                      min={0}
                      max={1}
                      value={submissionWeight}
                      onChange={(e) => setSubmissionWeight(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium" htmlFor="ansWeight">
                      answersWeight
                    </label>
                    <input
                      id="ansWeight"
                      className="mt-1 border rounded px-3 py-2"
                      type="number"
                      step={0.01}
                      min={0}
                      max={1}
                      value={answersWeight}
                      onChange={(e) => setAnswersWeight(Number(e.target.value))}
                    />
                  </div>
                  <button type="button" onClick={() => void scoreAnswers()} className="rounded px-4 py-2 bg-brand text-brand-fg text-sm">
                    Score
                  </button>
                </div>
              </div>

              <div>
                <button type="button" onClick={() => void finalizeEvaluation()} className="rounded px-4 py-2 border border-border text-sm">
                  Finalize evaluation
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

