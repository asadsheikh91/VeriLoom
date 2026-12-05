'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';
import { Avatar, Bar, Tag } from '@/components/ui/primitives';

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
  repoEvidence: RepoEvidence | null;
};

type RepoEvidence = {
  url: string;
  branch: string | null;
  treeCount: number;
  filesRead: { path: string; bytes: number; truncated: boolean }[];
  apiChecks: { host: string; found: boolean; files: string[] }[];
  notes: string[];
  error: string | null;
};

type DetailRes = { evaluation: EvalDetail };

const EVENT_LABELS: Record<string, string> = {
  TAB_SWITCH: 'Switched tab',
  WINDOW_BLUR: 'Window lost focus',
  COPY_ATTEMPT: 'Copy attempt',
  PASTE_ATTEMPT: 'Paste attempt',
  CURSOR_EXIT: 'Cursor left window',
  CURSOR_LEFT: 'Cursor left window',
  CONTEXT_MENU: 'Right-click',
  COPY_PASTE_DETECTED: 'Copy or paste attempt',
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
  const flags = ev?.proctoringViolationCount ?? 0;

  return (
    <RoleGuard allowedRoles={['COMPANY']}>
      <div className="mx-auto w-full max-w-[920px] space-y-6">
        <Link
          href={ev ? `/dashboard/company/jobs/${ev.jobId}/evaluations` : '#'}
          className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-ink-3 hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Back to evaluations
        </Link>

        {loading && <p className="text-[13.5px] text-ink-3">Loading…</p>}
        {error && (
          <p className="rounded-lg border border-danger/40 bg-red-50 px-4 py-3 text-sm text-danger" role="alert">
            {error}
          </p>
        )}

        {ev && (
          <>
            {/* ── Header ───────────────────────────────────────── */}
            <header className="card p-6 sm:p-8">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-4">
                  <Avatar name={ev.candidateName} className="h-12 w-12 text-[14px]" />
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-medium text-moss">{ev.jobTitle}</p>
                    <h1 className="mt-0.5 font-display text-[clamp(1.8rem,3.4vw,2.4rem)] leading-tight text-ink">
                      {ev.candidateName}
                    </h1>
                    <p className="mt-1 text-[13.5px] text-ink-3">
                      {ev.candidateEmail} · submitted {formatDateTime(ev.submittedAt)}
                    </p>
                    {ev.repoUrl && (
                      <a
                        href={ev.repoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-ghost mt-4 !px-3 !py-1.5 !text-[13px]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                        View repository
                      </a>
                    )}
                  </div>
                </div>

                {ev.finalScore !== null && (
                  <div className="shrink-0 rounded-2xl bg-ink px-8 py-5 text-white sm:text-right">
                    <p className="text-[12.5px] font-medium text-white/60">
                      Final score{ev.rank !== null ? ` · rank ${ev.rank}` : ''}
                    </p>
                    <p className="mt-1 font-display text-[64px] leading-none tabular-nums text-signal">
                      {ev.finalScore.toFixed(1)}
                    </p>
                    <p className="mt-1 text-[12.5px] text-white/50">out of 100</p>
                  </div>
                )}
              </div>

              <div className="mt-8 grid gap-4 sm:grid-cols-3">
                <Metric label="Rubric" value={ev.stage1WeightedScore} max={50} status={ev.stage1Status} />
                <Metric label="Interview" value={ev.stage2WeightedScore} max={50} status={ev.stage2Status ?? 'PENDING'} />
                <div className="rounded-xl bg-paper p-4">
                  <p className="text-[13px] font-medium text-ink-3">Integrity</p>
                  <div className="mt-3">
                    {flags === 0 ? <Tag tone="ok">Clean session</Tag> : <Tag tone="warn">{flags} flagged event{flags === 1 ? '' : 's'}</Tag>}
                  </div>
                  <p className="mt-2 text-[12.5px] text-ink-4">
                    {flags === 0 ? 'No tab switches, pastes or focus loss.' : 'See the log below.'}
                  </p>
                </div>
              </div>
            </header>

            {/* ── Code evidence ────────────────────────────────── */}
            {ev.repoEvidence && <CodeEvidence evidence={ev.repoEvidence} />}

            {/* ── Rubric ───────────────────────────────────────── */}
            <section className="card p-6 sm:p-8">
              <h2 className="font-display text-[20px] text-ink">Rubric scoring</h2>
              <p className="mt-1 text-[14px] text-ink-3">
                Scored against the company&apos;s rubric, question by question, with a written reason for every mark.
              </p>

              {ev.responseText && (
                <div className="mt-6 rounded-xl bg-paper p-5">
                  <p className="text-[13px] font-medium text-ink-3">Candidate&apos;s write-up</p>
                  <p className="mt-2 whitespace-pre-wrap text-[14.5px] leading-relaxed text-ink-2">{ev.responseText}</p>
                </div>
              )}

              {ev.stage1QuestionScores.length > 0 ? (
                <ol className="mt-6 divide-y divide-line">
                  {ev.stage1QuestionScores.map((q, i) => (
                    <li key={q.questionId} className="grid gap-x-8 gap-y-3 py-6 first:pt-0 md:grid-cols-[1fr_7rem]">
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-medium text-ink-4">Question {i + 1}</p>
                        <p className="mt-1 text-[16px] font-semibold leading-snug text-ink">{q.questionText}</p>
                        {q.feedback && (
                          <p className="mt-3 rounded-lg bg-signal-wash px-4 py-3 text-[14px] leading-relaxed text-ink-2">
                            <span className="font-semibold text-moss">Evaluator note · </span>
                            {q.feedback}
                          </p>
                        )}
                      </div>
                      <ScoreFig score={q.score} max={q.maxMarks} />
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-6 text-[14px] text-ink-3">
                  {ev.stage1Status === 'PENDING' || ev.stage1Status === 'PROCESSING'
                    ? 'Scoring in progress…'
                    : 'No question scores available.'}
                </p>
              )}
            </section>

            {/* ── Interview ────────────────────────────────────── */}
            {ev.stage2Status && (
              <section className="card p-6 sm:p-8">
                <h2 className="font-display text-[20px] text-ink">Interview</h2>
                <p className="mt-1 text-[14px] text-ink-3">
                  {ev.stage2StartedAt ? `Started ${formatDateTime(ev.stage2StartedAt)}` : 'Not started'}
                  {ev.stage2CompletedAt ? ` · completed ${formatDateTime(ev.stage2CompletedAt)}` : ''}
                </p>

                {ev.stage2Questions.length > 0 ? (
                  <ol className="mt-6 divide-y divide-line">
                    {ev.stage2Questions.map((q) => (
                      <li key={q.questionId} className="grid gap-x-8 gap-y-3 py-6 first:pt-0 md:grid-cols-[1fr_7rem]">
                        <div className="min-w-0">
                          <p className="text-[12.5px] font-medium text-ink-4">Question {q.order}</p>
                          <p className="mt-1 text-[16px] font-semibold leading-snug text-ink">{q.questionText}</p>

                          <div className="mt-3 rounded-lg bg-paper px-4 py-3">
                            <p className="text-[12.5px] font-medium text-ink-3">Candidate&apos;s answer</p>
                            {q.answerStatus === 'SKIPPED' || !q.answer ? (
                              <p className="mt-1 text-[14px] italic text-ink-4">Skipped. No answer given.</p>
                            ) : (
                              <p className="mt-1 whitespace-pre-wrap text-[14.5px] leading-relaxed text-ink-2">{q.answer}</p>
                            )}
                          </div>

                          {q.feedback && (
                            <p className="mt-3 rounded-lg bg-signal-wash px-4 py-3 text-[14px] leading-relaxed text-ink-2">
                              <span className="font-semibold text-moss">Evaluator note · </span>
                              {q.feedback}
                            </p>
                          )}
                        </div>
                        {q.score !== null ? (
                          <ScoreFig score={q.score} max={q.maxMarks} />
                        ) : (
                          <span className="text-[13px] text-ink-4 md:text-right">—</span>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-6 text-[14px] text-ink-3">Interview questions have not been generated yet.</p>
                )}
              </section>
            )}

            {/* ── Integrity ────────────────────────────────────── */}
            <section className="card p-6 sm:p-8">
              <h2 className="font-display text-[20px] text-ink">Integrity log</h2>
              {ev.proctoringEvents.length === 0 ? (
                <p className="mt-2 text-[14.5px] text-ink-3">
                  Nothing flagged. The session ran in focus, with no copy, paste or tab-switch events recorded.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-line">
                  {ev.proctoringEvents.map((pe) => (
                    <li key={pe.id} className="flex items-center justify-between gap-4 py-3">
                      <span className="flex items-center gap-3 text-[14.5px] font-medium text-ink">
                        <Tag tone="warn">Flag</Tag>
                        {EVENT_LABELS[pe.eventType] ?? pe.eventType}
                      </span>
                      <span className="text-[13px] text-ink-3">{formatDateTime(pe.occurredAt)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </RoleGuard>
  );
}

/** What the Stage 1 evaluator read from the candidate's repository, plus the deterministic API-usage checks. */
function CodeEvidence({ evidence }: { evidence: RepoEvidence }) {
  const repoName = evidence.url.replace(/^https?:\/\/(www\.)?github\.com\//, '');
  return (
    <section className="card p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-[20px] text-ink">Code evidence</h2>
          <p className="mt-1 text-[14px] text-ink-3">
            {evidence.error
              ? 'The evaluator could not read the repository, so it scored from the write-up alone.'
              : `The evaluator read ${evidence.filesRead.length} of ${evidence.treeCount} files in ${repoName}${
                  evidence.branch ? ` (${evidence.branch})` : ''
                } and checked the code against the brief.`}
          </p>
        </div>
        {evidence.error ? <Tag tone="warn">Repository unavailable</Tag> : <Tag tone="ok">Code read</Tag>}
      </div>

      {evidence.error && <p className="mt-4 rounded-lg bg-amber-50 px-4 py-3 text-[14px] text-amber-900">{evidence.error}</p>}

      {evidence.apiChecks.length > 0 && (
        <div className="mt-5">
          <p className="text-[13px] font-medium text-ink-3">Does the code call the API from the brief?</p>
          <ul className="mt-2 space-y-2">
            {evidence.apiChecks.map((c) => (
              <li key={c.host} className="flex flex-wrap items-center gap-2 text-[14px] text-ink-2">
                <Tag tone={c.found ? 'ok' : 'warn'}>{c.found ? 'Referenced' : 'Not found'}</Tag>
                <span className="font-semibold text-ink">{c.host}</span>
                {c.found && <span className="text-ink-3">in {c.files.join(', ')}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {evidence.filesRead.length > 0 && (
        <div className="mt-5">
          <p className="text-[13px] font-medium text-ink-3">Files read</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {evidence.filesRead.map((f) => (
              <li key={f.path} className="rounded-md bg-paper-3 px-2 py-1 font-mono text-[12px] text-ink-2" title={`${f.bytes} chars${f.truncated ? ', truncated' : ''}`}>
                {f.path}
              </li>
            ))}
          </ul>
        </div>
      )}

      {evidence.notes.length > 0 && (
        <ul className="mt-4 list-disc space-y-1 pl-5 text-[13px] text-ink-3">
          {evidence.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ScoreFig({ score, max }: { score: number; max: number }) {
  return (
    <div className="md:text-right">
      <p className="font-display text-[32px] leading-none tabular-nums text-ink">
        {score}
        <span className="ml-0.5 text-[13px] font-medium text-ink-4">/{max}</span>
      </p>
      <Bar value={score} max={max} className="mt-2.5 md:ml-auto md:w-24" />
    </div>
  );
}

function Metric({
  label,
  value,
  max,
  status
}: {
  label: string;
  value: number | null;
  max: number;
  status: string;
}) {
  const pending = value === null;
  return (
    <div className="rounded-xl bg-paper p-4">
      <p className="text-[13px] font-medium text-ink-3">{label}</p>
      <p className="mt-2 font-display text-[32px] leading-none tabular-nums text-ink">
        {pending ? '—' : value.toFixed(1)}
        <span className="ml-1 text-[13px] font-medium text-ink-4">/{max}</span>
      </p>
      <Bar value={value ?? 0} max={max} className="mt-3" />
      {pending && (
        <p className="mt-2 text-[12.5px] text-ink-4">
          {status === 'FAILED' ? 'Failed' : status === 'COMPLETED' ? 'Scoring…' : 'Pending'}
        </p>
      )}
    </div>
  );
}
