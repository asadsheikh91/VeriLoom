'use client';

import { useEffect, useMemo, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';
import Link from 'next/link';
import { formatDateTime } from '@/lib/format-date';

type SubmissionDetail = {
  id: string;
  taskId: string;
  attemptNumber: number;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'WITHDRAWN';
  repoUrl: string | null;
  explanation: string | null;
  startedAt: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  task: { id: string; title: string; slug: string; difficulty: string; status: string };
};

type EvaluationDto = {
  id: string;
  submissionId: string;
  status: 'PENDING' | 'COMPLETED';
  windowStart: string | null;
  windowEnd: string | null;
  finalizedAt: string | null;
  finalScore: number | null;
  feedbackSummary: string | null;
};

type EvaluationQuestionDto = {
  id: string;
  order: number;
  prompt: string;
};

export default function IndividualSubmissionDetailPage({
  params
}: {
  params: { submissionId: string };
}) {
  const { token } = useAuth();
  const submissionId = params.submissionId;

  const [submission, setSubmission] = useState<SubmissionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [evaluation, setEvaluation] = useState<{ evaluation: EvaluationDto; questions: EvaluationQuestionDto[] } | null>(null);
  const [evalLoading, setEvalLoading] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitAnswersLoading, setSubmitAnswersLoading] = useState(false);
  const [submitAnswersError, setSubmitAnswersError] = useState<string | null>(null);

  const refreshEvaluation = async () => {
    if (!token) return;
    setEvalError(null);
    setEvalLoading(true);
    try {
      const body = await apiRequest<{ evaluation: EvaluationDto; questions: EvaluationQuestionDto[] }>(
        `/api/evaluations/submission/${submissionId}`,
        { token }
      );
      setEvaluation(body.data);
      // Initialize answers for new question set.
      const initial: Record<string, string> = {};
      for (const q of body.data.questions) initial[q.id] = '';
      setAnswers(initial);
    } catch (err) {
      const maybeErr = err as ApiClientError;
      if (maybeErr.status === 404) {
        setEvaluation(null);
      } else {
        setEvalError(maybeErr.message);
      }
    } finally {
      setEvalLoading(false);
    }
  };

  const refreshSubmission = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const body = await apiRequest<SubmissionDetail>(`/api/submissions/me/${submissionId}`, { token });
      setSubmission(body.data);
    } catch (err) {
      const e = err as Error;
      setError(e.message || 'Failed to load submission');
      setSubmission(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) return;
    void (async () => {
      await refreshSubmission();
      await refreshEvaluation();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, submissionId]);

  const finalizeSubmission = async () => {
    if (!token) return;
    setError(null);
    setEvalError(null);
    setLoading(true);
    try {
      await apiRequest<SubmissionDetail>(`/api/submissions/me/${submissionId}/submit`, {
        method: 'PATCH',
        token
      });
      await refreshSubmission();
      await refreshEvaluation();
    } catch (err) {
      const e = err as Error;
      setError(e.message || 'Failed to finalize submission');
    } finally {
      setLoading(false);
    }
  };

  const canSubmitAnswers = useMemo(() => {
    if (!evaluation) return false;
    if (!evaluation.questions.length) return false;
    if (evaluation.evaluation.status === 'COMPLETED') return false;
    if (!evaluation.evaluation.windowStart || !evaluation.evaluation.windowEnd) return true;
    return true;
  }, [evaluation]);

  const submitAnswers = async () => {
    if (!token || !evaluation) return;
    setSubmitAnswersError(null);

    const answersArray = evaluation.questions.map((q) => ({
      questionId: q.id,
      answer: (answers[q.id] ?? '').trim()
    }));

    if (answersArray.some((a) => !a.answer)) {
      setSubmitAnswersError('Please provide an answer for every question.');
      return;
    }

    setSubmitAnswersLoading(true);
    try {
      await apiRequest<unknown>(`/api/evaluations/${evaluation.evaluation.id}/answers`, {
        method: 'POST',
        token,
        body: { answers: answersArray }
      });
      await refreshEvaluation();
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setSubmitAnswersError(maybeErr.code ? `${maybeErr.code}: ${maybeErr.message}` : maybeErr.message);
    } finally {
      setSubmitAnswersLoading(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['INDIVIDUAL']}>
      <div>
        <div className="flex items-center gap-3">
          <Link href="/dashboard/individual/submissions" className="text-sm underline">
            Back to submissions
          </Link>
        </div>

        {loading && <p className="mt-4">Loading...</p>}
        {error && <p className="mt-4 text-red-600">{error}</p>}

        {submission && (
          <div className="mt-6 space-y-4">
            <div className="border rounded p-4">
              <div className="font-semibold">Submission #{submission.attemptNumber}</div>
              <div className="text-sm text-fg-muted mt-1">Status: {submission.status}</div>
              <div className="text-sm text-fg mt-3">
                <div className="font-medium">Task:</div>
                <div>{submission.task.title}</div>
              </div>
              <div className="text-sm text-fg mt-3">
                <div className="font-medium">Repository:</div>
                <div className="break-all">{submission.repoUrl ?? 'No repo URL'}</div>
              </div>
              {submission.explanation && (
                <div className="text-sm text-fg mt-3">
                  <div className="font-medium">Explanation:</div>
                  <div className="whitespace-pre-wrap">{submission.explanation}</div>
                </div>
              )}

              {submission.status === 'IN_PROGRESS' && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() => void finalizeSubmission()}
                    className="rounded px-4 py-2 bg-brand text-brand-fg"
                    disabled={loading}
                  >
                    Submit work
                  </button>
                </div>
              )}
            </div>

            <div className="border rounded p-4">
              <h2 className="font-semibold">Evaluation</h2>
              {evalLoading && <p className="text-sm text-fg-muted mt-2">Loading evaluation...</p>}
              {evalError && <p className="text-sm text-red-600 mt-2">{evalError}</p>}

              {!evalLoading && !evalError && !evaluation && (
                <p className="text-sm text-fg-muted mt-2">Evaluation not started yet.</p>
              )}

              {evaluation && (
                <>
                  <div className="text-sm text-fg-muted mt-2">
                    Status: {evaluation.evaluation.status}
                  </div>
                  {evaluation.evaluation.windowStart && evaluation.evaluation.windowEnd && (
                    <div className="text-sm text-fg-muted mt-1">
                      Window: {formatDateTime(evaluation.evaluation.windowStart)} — {formatDateTime(evaluation.evaluation.windowEnd)}
                    </div>
                  )}

                  {evaluation.evaluation.finalizedAt && (
                    <div className="text-sm text-fg mt-3">
                      <div className="font-medium">Final score: {evaluation.evaluation.finalScore ?? '-'}</div>
                      {evaluation.evaluation.feedbackSummary && <div className="mt-1">{evaluation.evaluation.feedbackSummary}</div>}
                    </div>
                  )}

                  {evaluation.evaluation.status !== 'COMPLETED' && (
                    <div className="mt-5">
                      <h3 className="font-semibold">Answer follow-up questions</h3>

                      <div className="mt-3 space-y-4">
                        {evaluation.questions
                          .slice()
                          .sort((a, b) => a.order - b.order)
                          .map((q) => (
                            <div key={q.id}>
                              <div className="text-sm font-medium">{q.order}. {q.prompt}</div>
                              <textarea
                                className="mt-2 w-full border rounded px-3 py-2 min-h-[120px]"
                                value={answers[q.id] ?? ''}
                                onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                              />
                            </div>
                          ))}
                      </div>

                      {submitAnswersError && <p className="text-sm text-red-600 mt-3">{submitAnswersError}</p>}

                      <div className="mt-4 flex items-center gap-3">
                        <button
                          type="button"
                          disabled={!canSubmitAnswers || submitAnswersLoading}
                          onClick={() => void submitAnswers()}
                          className="rounded px-4 py-2 bg-brand text-brand-fg disabled:opacity-60"
                        >
                          {submitAnswersLoading ? 'Submitting...' : 'Submit answers'}
                        </button>
                        <button
                          type="button"
                          disabled={submitAnswersLoading}
                          onClick={() => void refreshEvaluation()}
                          className="rounded px-4 py-2 border border-border text-sm"
                        >
                          Refresh
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

