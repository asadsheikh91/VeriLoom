'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  ClipboardCheck,
  Target,
  TrendingUp,
  Users
} from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';
import { KpiCard } from '@/components/company-dashboard/KpiCard';
import { HiringFunnel } from '@/components/company-dashboard/HiringFunnel';
import { EngagementChart } from '@/components/company-dashboard/EngagementChart';
import { JobPerformanceTable } from '@/components/company-dashboard/JobPerformanceTable';
import { TopCandidatesPanel } from '@/components/company-dashboard/TopCandidatesPanel';
import { RecentActivity } from '@/components/company-dashboard/RecentActivity';
import type { CompanyDashboardData } from '@/types/company-dashboard';

type CompanyProfile = { companyName: string };

export default function CompanyDashboardHome() {
  const { token } = useAuth();
  const [dashboard, setDashboard] = useState<CompanyDashboardData | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [dashRes, profileRes] = await Promise.all([
        apiRequest<CompanyDashboardData>('/api/dashboard/company', { token, timeoutMs: 20_000 }),
        apiRequest<CompanyProfile>('/api/profiles/company/me', { token, timeoutMs: 12_000 })
      ]);
      setDashboard(dashRes.data);
      setCompanyName(profileRes.data.companyName ?? '');
    } catch (e) {
      const msg = e instanceof ApiClientError ? e.message : 'Failed to load dashboard';
      setError(msg);
      setDashboard(null);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleStatusChange = async (jobId: string, status: 'ACTIVE' | 'PAUSED' | 'ARCHIVED') => {
    if (!token) return;
    try {
      await apiRequest(`/api/company/jobs/${jobId}`, {
        method: 'PATCH',
        token,
        body: { status }
      });
      await load();
    } catch (e) {
      const msg = e instanceof ApiClientError ? e.message : 'Update failed';
      setError(msg);
    }
  };

  const displayName = companyName.trim() || 'your team';

  return (
    <RoleGuard allowedRoles={['COMPANY']}>
      <div className="mx-auto w-full max-w-[1440px] space-y-6">
        {loading && (
          <p className="rounded-2xl border border-[#e5e7eb] bg-white/90 px-6 py-10 text-center text-[#6b7280]">
            Loading hiring analytics…
          </p>
        )}

        {error && (
          <p className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}

        {!loading && dashboard && (
          <>
            <header className="rounded-2xl border border-[#e5e7eb] bg-gradient-to-br from-white via-white to-[#f7fee7] p-6 shadow-[0_12px_40px_rgba(0,0,0,0.08)] sm:p-8">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                <div className="max-w-2xl">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#65a30d]">
                    Company hiring
                  </p>
                  <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1f2937] sm:text-3xl">
                    Welcome back, {displayName}
                  </h1>
                  <p className="mt-2 text-[15px] leading-relaxed text-[#6b7280]">
                    Track how roles perform, where candidates drop off, and who is rising to the top — all
                    tied to real task and evaluation data.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/dashboard/company/jobs/new"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#84cc16] px-5 py-3 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(132,204,22,0.35)] transition hover:bg-[#65a30d]"
                  >
                    Post New Job
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                  <Link
                    href="/dashboard/company/candidates"
                    className="inline-flex items-center justify-center rounded-2xl border border-[#e5e7eb] bg-white px-5 py-3 text-sm font-semibold text-[#374151] shadow-sm transition hover:bg-[#f9fafb]"
                  >
                    View Candidates
                  </Link>
                </div>
              </div>
            </header>

            {!dashboard.hasJobs ? (
              <section className="rounded-2xl border border-dashed border-[#d9f99d] bg-[#f7fee7]/60 p-10 text-center">
                <Briefcase className="mx-auto h-12 w-12 text-[#84cc16]" aria-hidden />
                <h2 className="mt-4 text-lg font-bold text-[#1f2937]">Post your first job to unlock analytics</h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-[#6b7280]">
                  KPIs, funnel stages, and job-level performance populate from live data once you publish a role
                  linked to a skill track.
                </p>
                <Link
                  href="/dashboard/company/jobs/new"
                  className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-[#84cc16] px-6 py-3 text-sm font-semibold text-white shadow-md hover:bg-[#65a30d]"
                >
                  Post New Job
                </Link>
              </section>
            ) : null}

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
              <KpiCard
                title="Total jobs"
                value={dashboard.kpis.totalJobsPosted}
                icon={Briefcase}
                accentClass="bg-[#ecfccb] text-[#65a30d]"
              />
              <KpiCard
                title="Active jobs"
                value={dashboard.kpis.activeJobs}
                icon={Target}
                accentClass="bg-[#dcfce7] text-[#16a34a]"
              />
              <KpiCard
                title="Candidates"
                value={dashboard.kpis.totalCandidates}
                subtitle="Applicants ∪ task engagement"
                icon={Users}
                accentClass="bg-[#dbeafe] text-[#2563eb]"
              />
              <KpiCard
                title="Task attempts"
                value={dashboard.kpis.taskAttempts}
                subtitle="Scoped to your job tracks"
                icon={BarChart3}
                accentClass="bg-[#fef3c7] text-[#ca8a04]"
              />
              <KpiCard
                title="Qualified"
                value={dashboard.kpis.qualifiedCandidates}
                subtitle={`Score ≥ ${70}`}
                icon={ClipboardCheck}
                accentClass="bg-[#e0e7ff] text-[#4f46e5]"
              />
              <KpiCard
                title="Avg score"
                value={dashboard.kpis.averageCandidateScore ?? '—'}
                subtitle="Completed evaluations"
                icon={TrendingUp}
                accentClass="bg-[#fce7f3] text-[#be185d]"
              />
            </section>

            <div className="grid gap-6 xl:grid-cols-12">
              <div className="space-y-6 xl:col-span-7">
                <HiringFunnel funnel={dashboard.funnel} />
                <EngagementChart
                  series={dashboard.engagementChart}
                  overallPassRate={dashboard.overallPassRate}
                />
                <JobPerformanceTable jobs={dashboard.jobPerformance} onStatusChange={handleStatusChange} />
                <RecentActivity items={dashboard.recentActivity} />
              </div>
              <div className="space-y-6 xl:col-span-5">
                <TopCandidatesPanel
                  candidates={dashboard.topCandidates}
                  token={token}
                  onShortlistChange={() => void load()}
                />
              </div>
            </div>
          </>
        )}
      </div>
    </RoleGuard>
  );
}
