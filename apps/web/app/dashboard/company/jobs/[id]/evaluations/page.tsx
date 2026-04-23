'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Clock,
  Loader2,
  Shield,
  Trophy,
  XCircle
} from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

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
  PENDING: 'Pending',
  PROCESSING: 'Scoring…',
  COMPLETED: 'Scored',
  FAILED: 'Failed'
};

const S2_LABEL: Record<string, string> = {
  PENDING: 'Awaiting Stage 1',
  AWAITING_ADMIN: 'Awaiting admin review',
  ACTIVE: 'Window open',
  IN_PROGRESS: 'In progress',
  COMPLETED: 'Completed',
  INCOMPLETE: 'Incomplete',
  FAILED: 'Failed',
  RESCHEDULED: 'Rescheduled'
};

function stage1Color(s: string) {
  if (s === 'COMPLETED') return 'text-[#16a34a]';
  if (s === 'FAILED') return 'text-red-600';
  if (s === 'PROCESSING') return 'text-blue-600';
  return 'text-[#9ca3af]';
}

function stage2Color(s: string | null) {
  if (!s) return 'text-[#9ca3af]';
  if (s === 'COMPLETED') return 'text-[#16a34a]';
  if (s === 'FAILED' || s === 'INCOMPLETE') return 'text-amber-600';
  if (s === 'IN_PROGRESS' || s === 'ACTIVE' || s === 'RESCHEDULED') return 'text-blue-600';
  return 'text-[#9ca3af]';
}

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
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <div className="flex items-center gap-4">
          <Link
            href={`/dashboard/company/jobs/${jobId}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-[#6b7280] hover:text-[#84cc16]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back to job
          </Link>
        </div>

        <header>
          <h1 className="text-2xl font-bold text-[#1f2937]">Candidate evaluations</h1>
          <p className="mt-1 text-sm text-[#6b7280]">
            Ranked by final score (Stage 1 + Stage 2). Candidates still in progress are listed separately.
          </p>
        </header>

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

        {/* Ranked candidates */}
        {!loading && ranked.length > 0 && (
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#374151]">
              <Trophy className="h-4 w-4 text-[#84cc16]" aria-hidden />
              Ranked candidates
            </h2>
            <ul className="space-y-2">
              {ranked.map((ev) => (
                <EvalRow key={ev.evaluationId} ev={ev} jobId={jobId} />
              ))}
            </ul>
          </section>
        )}

        {/* In progress */}
        {!loading && inProgress.length > 0 && (
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[#374151]">
              <Clock className="h-4 w-4 text-[#9ca3af]" aria-hidden />
              Evaluations in progress
            </h2>
            <ul className="space-y-2">
              {inProgress.map((ev) => (
                <EvalRow key={ev.evaluationId} ev={ev} jobId={jobId} />
              ))}
            </ul>
          </section>
        )}

        {!loading && evaluations.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#e5e7eb] bg-white p-10 text-center">
            <Shield className="mx-auto h-10 w-10 text-[#9ca3af]" aria-hidden />
            <p className="mt-3 text-sm text-[#6b7280]">No evaluations yet for this job posting.</p>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

function EvalRow({ ev, jobId }: { ev: CandidateEval; jobId: string }) {
  const hasViolations = ev.proctoringViolationCount > 0;
  return (
    <li>
      <Link
        href={`/dashboard/company/evaluations/${ev.evaluationId}`}
        className="flex flex-col gap-3 rounded-2xl border border-[#e5e7eb] bg-white p-5 shadow-sm transition hover:border-[#d9f99d] hover:shadow-md sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0 flex-1 space-y-1.5">
          {/* Name + rank */}
          <div className="flex items-center gap-2">
            {ev.rank !== null && (
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1f2937] text-xs font-bold text-white">
                {ev.rank}
              </span>
            )}
            <p className="font-semibold text-[#1f2937] truncate">{ev.candidateName}</p>
            {hasViolations && (
              <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                <AlertTriangle className="h-3 w-3" aria-hidden />
                {ev.proctoringViolationCount} flag{ev.proctoringViolationCount !== 1 ? 's' : ''}
              </span>
            )}
          </div>

          {/* Stage statuses */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className={`flex items-center gap-1 font-medium ${stage1Color(ev.stage1Status)}`}>
              {ev.stage1Status === 'COMPLETED' ? (
                <CheckCircle className="h-3.5 w-3.5" aria-hidden />
              ) : ev.stage1Status === 'FAILED' ? (
                <XCircle className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
              )}
              S1: {S1_LABEL[ev.stage1Status] ?? ev.stage1Status}
              {ev.stage1WeightedScore !== null && (
                <span className="text-[#9ca3af]">({ev.stage1WeightedScore.toFixed(1)}/50)</span>
              )}
            </span>

            {ev.stage2Status && (
              <span className={`flex items-center gap-1 font-medium ${stage2Color(ev.stage2Status)}`}>
                <Shield className="h-3.5 w-3.5" aria-hidden />
                S2: {S2_LABEL[ev.stage2Status] ?? ev.stage2Status}
                {ev.stage2WeightedScore !== null && (
                  <span className="text-[#9ca3af]">({ev.stage2WeightedScore.toFixed(1)}/50)</span>
                )}
              </span>
            )}
          </div>

          <p className="text-[11px] text-[#9ca3af]">Submitted {formatDateTime(ev.submittedAt)}</p>
        </div>

        {/* Final score */}
        <div className="flex items-center gap-4">
          {ev.finalScore !== null ? (
            <div className="text-right">
              <p className="text-2xl font-bold text-[#1f2937]">{ev.finalScore.toFixed(1)}</p>
              <p className="text-xs text-[#9ca3af]">/ 100</p>
            </div>
          ) : (
            <p className="text-sm text-[#9ca3af]">—</p>
          )}
          <ArrowRight className="h-4 w-4 shrink-0 text-[#65a30d]" aria-hidden />
        </div>
      </Link>
    </li>
  );
}
