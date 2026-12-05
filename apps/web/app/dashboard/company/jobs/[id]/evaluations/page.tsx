'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';
import { Avatar, Bar, EmptyState, PageHeader, SectionHead, Tag } from '@/components/ui/primitives';

type CandidateEval = {
  evaluationId: string;
  applicationId: string;
  candidateName: string;
  candidateEmail: string;
  submittedAt: string;
  stage1Status: string;
  stage2Status: string | null;
  finalScore: number | null;
  stage1WeightedScore: number | null;
  stage2WeightedScore: number | null;
  proctoringViolationCount: number;
  rank: number | null;
};

type ListRes = { evaluations: CandidateEval[] };

const S1_LABEL: Record<string, string> = {
  PENDING: 'Queued',
  PROCESSING: 'Scoring…',
  COMPLETED: 'Scored',
  FAILED: 'Failed'
};

const S2_LABEL: Record<string, string> = {
  PENDING: 'Awaiting Stage 1',
  AWAITING_ADMIN: 'Awaiting review',
  ACTIVE: 'Window open',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Scoring…',
  INCOMPLETE: 'Missed',
  FORFEITED: 'Forfeited',
  FAILED: 'Failed',
  RESCHEDULED: 'Rescheduled'
};

const fmt = (n: number | null) => (n === null ? '—' : n.toFixed(1));

export default function JobEvaluationsPage() {
  const params = useParams();
  const jobId = String(params.id ?? '');
  const { token } = useAuth();

  const [evaluations, setEvaluations] = useState<CandidateEval[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !jobId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<ListRes>(`/api/company/jobs/${jobId}/evaluations`, { token });
      setEvaluations(res.data.evaluations);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Failed to load evaluations');
    } finally {
      setLoading(false);
    }
  }, [token, jobId]);

  useEffect(() => {
    void load();
  }, [load]);

  const ranked = evaluations.filter((e) => e.finalScore !== null);
  const inProgress = evaluations.filter((e) => e.finalScore === null);

  return (
    <RoleGuard allowedRoles={['COMPANY']}>
      <div className="mx-auto w-full max-w-[1080px] space-y-8">
        <div className="space-y-5">
          <Link
            href={`/dashboard/company/jobs/${jobId}`}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-ink-3 hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to challenge
          </Link>
          <PageHeader
            eyebrow="Candidate evaluations"
            title={
              <>
                The shortlist, <em>ranked.</em>
              </>
            }
            lede="Stage 1 (rubric) and Stage 2 (interview) each carry half of the final score. Integrity flags sit next to the number."
          />
        </div>

        {loading && <p className="text-[13.5px] text-ink-3">Loading…</p>}
        {error && (
          <p className="rounded-lg border border-danger/40 bg-red-50 px-4 py-3 text-sm text-danger" role="alert">
            {error}
          </p>
        )}

        {!loading && ranked.length > 0 && (
          <section>
            <SectionHead title="Ranked" />
            <div className="card overflow-hidden">
              <div className="hidden grid-cols-[2rem_2.4fr_1fr_1fr_0.9fr_0.8fr_1rem] items-center gap-4 border-b border-line bg-paper px-5 py-3 text-[12.5px] font-medium text-ink-3 md:grid">
                <span>#</span>
                <span>Candidate</span>
                <span>Rubric</span>
                <span>Interview</span>
                <span>Integrity</span>
                <span className="text-right">Final</span>
                <span />
              </div>
              <ul className="divide-y divide-line">
                {ranked.map((ev) => (
                  <Row key={ev.evaluationId} ev={ev} />
                ))}
              </ul>
            </div>
          </section>
        )}

        {!loading && inProgress.length > 0 && (
          <section>
            <SectionHead title="In progress" />
            <ul className="card divide-y divide-line overflow-hidden">
              {inProgress.map((ev) => (
                <li key={ev.evaluationId}>
                  <Link
                    href={`/dashboard/company/evaluations/${ev.evaluationId}`}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-paper"
                  >
                    <div className="flex items-center gap-3">
                      <Avatar name={ev.candidateName} />
                      <div>
                        <p className="text-[15px] font-semibold text-ink">{ev.candidateName}</p>
                        <p className="text-[13px] text-ink-3">Submitted {formatDateTime(ev.submittedAt)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Tag tone={ev.stage1Status === 'FAILED' ? 'warn' : 'info'}>
                        Rubric · {S1_LABEL[ev.stage1Status] ?? ev.stage1Status}
                      </Tag>
                      {ev.stage2Status ? (
                        <Tag tone={['INCOMPLETE', 'FORFEITED', 'FAILED'].includes(ev.stage2Status) ? 'warn' : 'neutral'}>
                          Interview · {S2_LABEL[ev.stage2Status] ?? ev.stage2Status}
                        </Tag>
                      ) : null}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {!loading && evaluations.length === 0 && (
          <EmptyState
            title="No evaluations yet"
            body="When candidates submit this challenge, they'll appear here as soon as they're scored."
          />
        )}
      </div>
    </RoleGuard>
  );
}

function Row({ ev }: { ev: CandidateEval }) {
  const flags = ev.proctoringViolationCount;
  return (
    <li>
      <Link
        href={`/dashboard/company/evaluations/${ev.evaluationId}`}
        className="group grid items-center gap-x-4 gap-y-3 px-5 py-4 transition-colors hover:bg-paper md:grid-cols-[2rem_2.4fr_1fr_1fr_0.9fr_0.8fr_1rem]"
      >
        <span className="text-[13px] font-medium tabular-nums text-ink-4">{ev.rank ?? ''}</span>

        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={ev.candidateName} />
          <div className="min-w-0">
            <p className="truncate text-[15.5px] font-semibold text-ink">{ev.candidateName}</p>
            <p className="text-[13px] text-ink-3">Submitted {formatDateTime(ev.submittedAt)}</p>
          </div>
        </div>

        <ScoreCell label="Rubric" value={ev.stage1WeightedScore} />
        <ScoreCell label="Interview" value={ev.stage2WeightedScore} />

        <div>
          {flags > 0 ? (
            <Tag tone="warn">
              {flags} flag{flags === 1 ? '' : 's'}
            </Tag>
          ) : (
            <Tag tone="ok">Clean</Tag>
          )}
        </div>

        <p className="font-display text-[30px] leading-none tabular-nums text-ink md:text-right">{fmt(ev.finalScore)}</p>

        <ChevronRight
          className="hidden h-4 w-4 text-ink-4 transition-transform group-hover:translate-x-0.5 group-hover:text-ink md:block"
          aria-hidden
        />
      </Link>
    </li>
  );
}

function ScoreCell({ label, value }: { label: string; value: number | null }) {
  return (
    <div>
      <p className="text-[13.5px] tabular-nums text-ink-2">
        <span className="mr-1.5 text-[12px] text-ink-4 md:hidden">{label}</span>
        {fmt(value)}
        <span className="text-ink-4"> / 50</span>
      </p>
      <Bar value={value ?? 0} max={50} className="mt-1.5" />
    </div>
  );
}
