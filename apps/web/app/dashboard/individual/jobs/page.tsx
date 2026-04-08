'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Briefcase, Clock } from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type JobRow = {
  id: string;
  title: string;
  dueAt: string;
  track: { id: string; title: string; slug: string };
  organizationName: string;
  applicantCount: number;
  isPastDue: boolean;
};

type ListRes = { jobs: JobRow[] };

export default function IndividualJobBoardPage() {
  const { token } = useAuth();
  const [jobs, setJobs] = useState<JobRow[]>([]);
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
      const res = await apiRequest<ListRes>('/api/job-postings', { token });
      setJobs(res.data.jobs);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Failed to load jobs');
      setJobs([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <RoleGuard allowedRoles={['INDIVIDUAL']}>
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <header>
          <h1 className="text-2xl font-bold text-[#1f2937]">Job board</h1>
          <p className="mt-2 text-sm text-[#6b7280]">
            Open a role to read instructions, download materials, and submit your response before the deadline.
          </p>
        </header>

        {loading && <p className="text-[#6b7280]">Loading…</p>}
        {error && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        )}

        {!loading && !jobs.length ? (
          <div className="rounded-2xl border border-dashed border-[#e5e7eb] bg-white p-10 text-center">
            <Briefcase className="mx-auto h-10 w-10 text-[#9ca3af]" aria-hidden />
            <p className="mt-3 text-sm text-[#6b7280]">No open jobs right now. Check back later.</p>
          </div>
        ) : null}

        <ul className="space-y-3">
          {jobs.map((j) => (
            <li key={j.id}>
              <Link
                href={`/dashboard/individual/jobs/${j.id}`}
                className="flex flex-col gap-2 rounded-2xl border border-[#e5e7eb] bg-white p-5 shadow-sm transition hover:border-[#d9f99d] hover:shadow-md sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold text-[#1f2937]">{j.title}</p>
                  <p className="text-sm text-[#6b7280]">
                    {j.organizationName} · {j.track.title}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[#9ca3af]">
                    <Clock className="h-3.5 w-3.5" aria-hidden />
                    Due {new Date(j.dueAt).toLocaleString()}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#65a30d]">
                  View
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </RoleGuard>
  );
}
