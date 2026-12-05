'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';
import { Avatar, CardList, EmptyState, PageHeader, SectionHead, StatStrip, Tag } from '@/components/ui/primitives';
import type { CompanyDashboardData, JobPerformanceRow } from '@/types/company-dashboard';

type CandidateEval = {
  evaluationId: string;
  candidateName: string;
  finalScore: number | null;
  proctoringViolationCount: number;
  rank: number | null;
};

type Scored = CandidateEval & { jobId: string; jobTitle: string };

type CompanyProfile = { companyName: string };

type JobStatus = 'ACTIVE' | 'PAUSED' | 'ARCHIVED';

export default function CompanyDashboardHome() {
  const { token } = useAuth();
  const [dashboard, setDashboard] = useState<CompanyDashboardData | null>(null);
  const [evals, setEvals] = useState<Record<string, CandidateEval[]>>({});
  const [companyName, setCompanyName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      const [dashRes, profileRes] = await Promise.all([
        apiRequest<CompanyDashboardData>('/api/dashboard/company', { token, timeoutMs: 20_000 }),
        apiRequest<CompanyProfile>('/api/profiles/company/me', { token, timeoutMs: 12_000 })
      ]);
      setDashboard(dashRes.data);
      setCompanyName(profileRes.data.companyName ?? '');

      // Per-challenge evaluations are the source of truth for scores (the dashboard KPIs only count legacy track tasks).
      const results = await Promise.allSettled(
        dashRes.data.jobPerformance.map((j) =>
          apiRequest<{ evaluations: CandidateEval[] }>(`/api/company/jobs/${j.id}/evaluations`, { token })
        )
      );
      const byJob: Record<string, CandidateEval[]> = {};
      results.forEach((r, i) => {
        byJob[dashRes.data.jobPerformance[i]!.id] = r.status === 'fulfilled' ? r.value.data.evaluations : [];
      });
      setEvals(byJob);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Failed to load dashboard');
      setDashboard(null);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleStatusChange = async (jobId: string, status: JobStatus) => {
    if (!token) return;
    try {
      await apiRequest(`/api/company/jobs/${jobId}`, { method: 'PATCH', token, body: { status } });
      await load();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Update failed');
    }
  };

  const jobs: JobPerformanceRow[] = useMemo(() => dashboard?.jobPerformance ?? [], [dashboard]);

  const scored: Scored[] = useMemo(
    () =>
      jobs.flatMap((j) =>
        (evals[j.id] ?? [])
          .filter((e) => e.finalScore !== null)
          .map((e) => ({ ...e, jobId: j.id, jobTitle: j.title }))
      ),
    [jobs, evals]
  );
  const leaderboard = useMemo(
    () => [...scored].sort((a, b) => (b.finalScore ?? 0) - (a.finalScore ?? 0)).slice(0, 6),
    [scored]
  );
  const avg = scored.length ? scored.reduce((s, e) => s + (e.finalScore ?? 0), 0) / scored.length : null;
  const flagged = scored.filter((e) => e.proctoringViolationCount > 0).length;
  const totalApplicants = jobs.reduce((s, j) => s + j.applicants, 0);

  return (
    <RoleGuard allowedRoles={['COMPANY']}>
      <div className="mx-auto w-full max-w-[1080px] space-y-10">
        <PageHeader
          eyebrow={companyName.trim() || 'Hiring overview'}
          title={
            <>
              Who&apos;s actually <em>good?</em>
            </>
          }
          lede="Every candidate below shipped real work and was interviewed about it. Rank them, read the evidence, decide."
          actions={
            <>
              <Link href="/dashboard/company/jobs/new" className="btn-primary">
                Post a challenge
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <Link href="/dashboard/company/candidates" className="btn-ghost">
                All candidates
              </Link>
            </>
          }
        />

        {error && (
          <p className="rounded-lg border border-danger/40 bg-red-50 px-4 py-3 text-sm text-danger" role="alert">
            {error}
          </p>
        )}

        {loading && <p className="text-[13.5px] text-ink-3">Loading…</p>}

        {!loading && dashboard && (
          <>
            <StatStrip
              stats={[
                { label: 'Live challenges', value: dashboard.kpis.activeJobs, hint: `${dashboard.kpis.totalJobsPosted} posted` },
                { label: 'Applications', value: totalApplicants },
                { label: 'Verified candidates', value: scored.length, hint: 'rubric + interview done' },
                { label: 'Average score', value: avg === null ? '—' : avg.toFixed(0), hint: avg === null ? undefined : 'out of 100' },
                { label: 'Flagged sessions', value: flagged, hint: flagged ? 'review integrity log' : 'all clean' },
              ]}
            />

            <section>
              <SectionHead title="Top candidates" sub="Best combined score across all your challenges" />
              {leaderboard.length === 0 ? (
                <EmptyState
                  title="No verified candidates yet"
                  body="Candidates appear here once their submission is scored and their interview is complete."
                />
              ) : (
                <CardList>
                  {leaderboard.map((c, i) => (
                    <li key={c.evaluationId}>
                      <Link
                        href={`/dashboard/company/evaluations/${c.evaluationId}`}
                        className="group grid items-center gap-x-4 gap-y-2 px-5 py-4 transition-colors hover:bg-paper md:grid-cols-[1.5rem_auto_1fr_auto_5rem_1rem]"
                      >
                        <span className="text-[13px] font-medium tabular-nums text-ink-4">{i + 1}</span>
                        <Avatar name={c.candidateName} />
                        <div className="min-w-0">
                          <p className="truncate text-[15.5px] font-semibold text-ink">{c.candidateName}</p>
                          <p className="truncate text-[13px] text-ink-3">{c.jobTitle}</p>
                        </div>
                        {c.proctoringViolationCount > 0 ? (
                          <Tag tone="warn">
                            {c.proctoringViolationCount} flag{c.proctoringViolationCount === 1 ? '' : 's'}
                          </Tag>
                        ) : (
                          <Tag tone="ok">Clean</Tag>
                        )}
                        <p className="font-display text-[28px] leading-none tabular-nums text-ink md:text-right">
                          {(c.finalScore ?? 0).toFixed(1)}
                        </p>
                        <ChevronRight className="hidden h-4 w-4 text-ink-4 transition-transform group-hover:translate-x-0.5 group-hover:text-ink md:block" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </CardList>
              )}
            </section>

            <section>
              <SectionHead
                title="Your challenges"
                action={
                  <Link href="/dashboard/company/jobs/new" className="text-[13.5px] font-medium text-ink-3 hover:text-ink">
                    New challenge
                  </Link>
                }
              />
              {jobs.length === 0 ? (
                <EmptyState
                  title="Post your first challenge"
                  body="Pick a real API, write the brief and rubric, and candidates can start submitting."
                  action={
                    <Link href="/dashboard/company/jobs/new" className="btn-ink">
                      Post a challenge
                    </Link>
                  }
                />
              ) : (
                <CardList>
                  {jobs.map((j) => {
                    const list = evals[j.id] ?? [];
                    const done = list.filter((e) => e.finalScore !== null).length;
                    return (
                      <li key={j.id} className="grid items-center gap-x-6 gap-y-3 px-5 py-4 md:grid-cols-[1fr_auto_auto_auto]">
                        <div className="min-w-0">
                          <Link href={`/dashboard/company/jobs/${j.id}`} className="text-[15.5px] font-semibold text-ink hover:underline">
                            {j.title}
                          </Link>
                          <p className="mt-0.5 text-[13px] text-ink-3">
                            {j.track?.title ? `${j.track.title} · ` : ''}
                            {j.dueAt ? `due ${formatDateTime(j.dueAt)}` : 'no deadline'}
                          </p>
                        </div>
                        <p className="text-[13.5px] tabular-nums text-ink-3">
                          <span className="font-semibold text-ink">{j.applicants}</span> applied ·{' '}
                          <span className="font-semibold text-ink">{done}</span> verified
                        </p>
                        <select
                          aria-label={`Status of ${j.title}`}
                          value={j.status}
                          onChange={(e) => void handleStatusChange(j.id, e.target.value as JobStatus)}
                          className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-[13px] font-medium text-ink focus:border-ink focus:outline-none"
                        >
                          <option value="ACTIVE">Active</option>
                          <option value="PAUSED">Paused</option>
                          <option value="ARCHIVED">Archived</option>
                          {!['ACTIVE', 'PAUSED', 'ARCHIVED'].includes(j.status) && <option value={j.status}>{j.status}</option>}
                        </select>
                        <Link
                          href={`/dashboard/company/jobs/${j.id}/evaluations`}
                          className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-ink hover:underline"
                        >
                          Evaluations
                          <ChevronRight className="h-4 w-4" aria-hidden />
                        </Link>
                      </li>
                    );
                  })}
                </CardList>
              )}
            </section>
          </>
        )}
      </div>
    </RoleGuard>
  );
}
