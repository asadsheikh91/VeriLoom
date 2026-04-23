'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle,
  Clock,
  ExternalLink,
  Loader2,
  Shield,
  XCircle
} from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type Stage1QuestionScore = {
  questionId: string;
  questionText: string;
  maxMarks: number;
  score: number;
  feedback: string;
};

type Stage2QA = {
  questionId: string;
  order: number;
  questionText: string;
  answer: string | null;
  answerStatus: string;
  score: number | null;
  maxMarks: number;
  feedback: string | null;
};

type ProctoringEvent = {
  id: string;
  eventType: string;
  occurredAt: string;
};

type EvalDetail = {
  id: string;
  candidateName: string;
  candidateEmail: string;
  jobTitle: string;
  jobId: string;
  submittedAt: string;
  repoUrl: string | null;
  responseText: string | null;

  stage1Status: string;
  stage1Score: number | null;
  stage1MaxScore: number | null;
  stage1WeightedScore: number | null;
  stage1QuestionScores: Stage1QuestionScore[];

  stage2Status: string | null;
  stage2Score: number | null;
  stage2WeightedScore: number | null;
  stage2Questions: Stage2QA[];
  stage2StartedAt: string | null;
  stage2CompletedAt: string | null;

  finalScore: number | null;
  rank: number | null;
  proctoringEvents: ProctoringEvent[];
  proctoringViolationCount: number;
};

type DetailRes = { evaluation: EvalDetail };

const EVENT_LABELS: Record<string, string> = {
  TAB_SWITCH: 'Tab switch',
  WINDOW_BLUR: 'Window blur',
  COPY_ATTEMPT: 'Copy attempt',
  PASTE_ATTEMPT: 'Paste attempt',
  CURSOR_EXIT: 'Cursor left window',
  FULLSCREEN_EXIT: 'Exited fullscreen',
  RIGHT_CLICK: 'Right-click'
};

export default function CompanyEvaluationDetailPage() {
  const params = useParams();
  const evaluationId = String(params.evaluationId ?? '');
  const { token } = useAuth();

  const [evaluation, setEvaluation] = useState<EvalDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !evaluationId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<DetailRes>(`/api/company/evaluations/${evaluationId}`, { token });
      setEvaluation(res.data.evaluation);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Failed to load evaluation');
    } finally {
      setLoading(false);
    }
  }, [token, evaluationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const ev = evaluation;

  return (
    <RoleGuard allowedRoles={['COMPANY']}>
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <Link
          href={ev ? `/dashboard/company/jobs/${ev.jobId}/evaluations` : '#'}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#6b7280] hover:text-[#84cc16]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to evaluations
        </Link>

        {loading && (
          <p className="flex items-center gap-2 text-[#6b7280]">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
            Loading…
          </p>
        )}
        {error && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {ev && (
          <div className="space-y-6">
            {/* ── Header card ──────────────────────────────────── */}
            <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#65a30d]">
                    {ev.jobTitle}
                  </p>
                  <h1 className="mt-1 text-xl font-bold text-[#1f2937]">{ev.candidateName}</h1>
                  <p className="text-sm text-[#6b7280]">{ev.candidateEmail}</p>
                  <p className="mt-1 text-xs text-[#9ca3af]">
                    Submitted {formatDateTime(ev.submittedAt)}
                  </p>
                </div>

                {ev.finalScore !== null && (
                  <div className="shrink-0 rounded-2xl border border-[#d9f99d] bg-[#f7fee7] px-6 py-4 text-center">
                    {ev.rank !== null && (
                      <p className="text-xs font-semibold text-[#6b7280]">Rank #{ev.rank}</p>
                    )}
                    <p className="text-3xl font-bold text-[#1f2937]">{ev.finalScore.toFixed(1)}</p>
                    <p className="text-xs text-[#9ca3af]">/ 100</p>
                  </div>
                )}
              </div>

              {/* Score breakdown */}
              <div className="mt-4 flex flex-wrap gap-4">
                <ScorePill
                  label="Stage 1"
                  score={ev.stage1WeightedScore}
                  max={50}
                  status={ev.stage1Status}
                />
                {ev.stage2Status && (
                  <ScorePill
                    label="Stage 2"
                    score={ev.stage2WeightedScore}
                    max={50}
                    status={ev.stage2Status}
                  />
                )}
              </div>

              {/* Links */}
              {ev.repoUrl && (
                <a
                  href={ev.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#e5e7eb] px-3 py-1.5 text-xs font-semibold text-[#65a30d] hover:bg-[#f7fee7]"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  View repository
                </a>
              )}
            </div>

            {/* ── Stage 1 detail ────────────────────────────────── */}
            <section className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[#1f2937]">
                <CheckCircle className="h-4 w-4 text-[#84cc16]" aria-hidden />
                Stage 1 — Submission scoring
              </h2>
              <p className="mt-1 text-xs text-[#9ca3af]">
                AI scored the candidate's submission against each assessment question.
              </p>

              {ev.responseText && (
                <div className="mt-4 rounded-xl bg-[#f9fafb] p-4">
                  <p className="mb-2 text-xs font-medium text-[#6b7280]">Written response</p>
                  <p className="whitespace-pre-wrap text-sm text-[#374151]">{ev.responseText}</p>
                </div>
              )}

              {ev.stage1QuestionScores.length > 0 ? (
                <ul className="mt-4 space-y-4">
                  {ev.stage1QuestionScores.map((q, i) => (
                    <li key={q.questionId} className="rounded-xl border border-[#f3f4f6] p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#9ca3af]">Q{i + 1}</p>
                          <p className="mt-0.5 text-sm text-[#374151]">{q.questionText}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-lg font-bold text-[#1f2937]">
                            {q.score}
                            <span className="text-xs font-normal text-[#9ca3af]">/{q.maxMarks}</span>
                          </p>
                        </div>
                      </div>
                      {q.feedback && (
                        <p className="mt-2 rounded-lg bg-[#f9fafb] px-3 py-2 text-xs text-[#6b7280]">
                          {q.feedback}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-[#9ca3af]">
                  {ev.stage1Status === 'PENDING' || ev.stage1Status === 'PROCESSING'
                    ? 'Scoring in progress…'
                    : 'No question scores available.'}
                </p>
              )}
            </section>

            {/* ── Stage 2 detail ────────────────────────────────── */}
            {ev.stage2Status && (
              <section className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-[#1f2937]">
                  <Shield className="h-4 w-4 text-[#84cc16]" aria-hidden />
                  Stage 2 — Verification round
                </h2>
                <div className="mt-1 flex flex-wrap gap-4 text-xs text-[#9ca3af]">
                  {ev.stage2StartedAt && <span>Started {formatDateTime(ev.stage2StartedAt)}</span>}
                  {ev.stage2CompletedAt && (
                    <span>Completed {formatDateTime(ev.stage2CompletedAt)}</span>
                  )}
                </div>

                {ev.stage2Questions.length > 0 ? (
                  <ul className="mt-4 space-y-4">
                    {ev.stage2Questions.map((q) => (
                      <li key={q.questionId} className="rounded-xl border border-[#f3f4f6] p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[#9ca3af]">Q{q.order}</p>
                            <p className="mt-0.5 text-sm font-medium text-[#1f2937]">
                              {q.questionText}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            {q.score !== null ? (
                              <p className="text-lg font-bold text-[#1f2937]">
                                {q.score}
                                <span className="text-xs font-normal text-[#9ca3af]">/{q.maxMarks}</span>
                              </p>
                            ) : (
                              <p className="text-sm text-[#9ca3af]">—</p>
                            )}
                          </div>
                        </div>

                        {/* Answer */}
                        <div className="mt-3">
                          {q.answerStatus === 'SKIPPED' || !q.answer ? (
                            <p className="text-xs italic text-[#9ca3af]">No answer provided (skipped)</p>
                          ) : (
                            <div className="rounded-lg bg-[#f9fafb] px-3 py-2 text-sm text-[#374151] whitespace-pre-wrap">
                              {q.answer}
                            </div>
                          )}
                        </div>

                        {q.feedback && (
                          <p className="mt-2 rounded-lg bg-[#f0fdf4] px-3 py-2 text-xs text-[#365314]">
                            {q.feedback}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-[#9ca3af]">
                    Stage 2 questions have not been generated yet.
                  </p>
                )}
              </section>
            )}

            {/* ── Proctoring log ────────────────────────────────── */}
            {ev.proctoringEvents.length > 0 && (
              <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                  <AlertTriangle className="h-4 w-4" aria-hidden />
                  Proctoring log — {ev.proctoringViolationCount} event
                  {ev.proctoringViolationCount !== 1 ? 's' : ''}
                </h2>
                <p className="mt-1 text-xs text-amber-700">
                  These events were automatically recorded during the Stage 2 session.
                </p>
                <ul className="mt-4 divide-y divide-amber-200">
                  {ev.proctoringEvents.map((pe) => (
                    <li key={pe.id} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="text-sm font-medium text-amber-900">
                        {EVENT_LABELS[pe.eventType] ?? pe.eventType}
                      </span>
                      <span className="text-xs text-amber-700">{formatDateTime(pe.occurredAt)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

function ScorePill({
  label,
  score,
  max,
  status
}: {
  label: string;
  score: number | null;
  max: number;
  status: string;
}) {
  const done = status === 'COMPLETED';
  const failed = status === 'FAILED';
  return (
    <div
      className={`rounded-xl border px-3 py-2 text-center ${
        done
          ? 'border-[#d9f99d] bg-[#f7fee7]'
          : failed
            ? 'border-red-200 bg-red-50'
            : 'border-[#e5e7eb] bg-[#f9fafb]'
      }`}
    >
      <p className="text-xs font-medium text-[#6b7280]">{label}</p>
      {score !== null ? (
        <p className="text-xl font-bold text-[#1f2937]">
          {score.toFixed(1)}
          <span className="text-xs font-normal text-[#9ca3af]">/{max}</span>
        </p>
      ) : (
        <p className="text-sm text-[#9ca3af]">
          {done ? '0' : failed ? <XCircle className="mx-auto h-4 w-4 text-red-500" aria-hidden /> : <Loader2 className="mx-auto h-4 w-4 animate-spin text-[#9ca3af]" aria-hidden />}
        </p>
      )}
    </div>
  );
}
