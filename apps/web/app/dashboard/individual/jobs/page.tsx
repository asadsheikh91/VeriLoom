'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Briefcase, Clock, Filter, X } from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type JobRow = {
  id: string;
  title: string;
  dueAt: string;
  track: { id: string; title: string; slug: string } | null;
  organizationName: string;
  applicantCount: number;
  isPastDue: boolean;
  location: string | null;
  employmentType: string;
  workArrangement: string;
  jobField: string | null;
};

type ListRes = { jobs: JobRow[] };

const EMP_LABELS: Record<string, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship'
};
const ARR_LABELS: Record<string, string> = {
  REMOTE: 'Remote',
  ONSITE: 'On-site',
  HYBRID: 'Hybrid'
};

export default function IndividualJobBoardPage() {
  const { token } = useAuth();
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [location, setLocation] = useState('');
  const [empType, setEmpType] = useState('');
  const [arrangement, setArrangement] = useState('');
  const [jobField, setJobField] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const load = useCallback(async () => {
    if (!token) { setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<ListRes>('/api/job-postings', {
        token,
        query: {
          ...(location.trim() ? { location: location.trim() } : {}),
          ...(empType ? { employmentType: empType } : {}),
          ...(arrangement ? { workArrangement: arrangement } : {}),
          ...(jobField.trim() ? { jobField: jobField.trim() } : {})
        }
      });
      setJobs(res.data.jobs);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Failed to load jobs');
      setJobs([]);
    } finally {
      setLoading(false);
    }
  }, [token, location, empType, arrangement, jobField]);

  useEffect(() => { void load(); }, [load]);

  const clearFilters = () => {
    setLocation(''); setEmpType(''); setArrangement(''); setJobField('');
  };
  const hasFilters = location || empType || arrangement || jobField;

  return (
    <RoleGuard allowedRoles={['INDIVIDUAL']}>
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#1f2937]">Job board</h1>
            <p className="mt-1 text-sm text-[#6b7280]">
              Open a role to read instructions and submit your work before the deadline.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((f) => !f)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e5e7eb] bg-white px-4 py-2 text-sm font-semibold text-[#374151] shadow-sm hover:bg-[#f9fafb]"
          >
            <Filter className="h-4 w-4" aria-hidden />
            {showFilters ? 'Hide filters' : 'Filters'}
            {hasFilters ? (
              <span className="ml-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#84cc16] text-[10px] font-bold text-white">
                ·
              </span>
            ) : null}
          </button>
        </header>

        {showFilters && (
          <div className="rounded-2xl border border-[#e5e7eb] bg-white p-5 shadow-sm">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#6b7280]">Location</label>
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="New York, Remote…"
                  className="w-full rounded-xl border border-[#e5e7eb] bg-[#f8fafc] px-3 py-2 text-sm outline-none focus:border-[#84cc16]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#6b7280]">Field / niche</label>
                <input
                  value={jobField}
                  onChange={(e) => setJobField(e.target.value)}
                  placeholder="React, Marketing, Sales…"
                  className="w-full rounded-xl border border-[#e5e7eb] bg-[#f8fafc] px-3 py-2 text-sm outline-none focus:border-[#84cc16]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#6b7280]">Employment type</label>
                <select
                  value={empType}
                  onChange={(e) => setEmpType(e.target.value)}
                  className="w-full rounded-xl border border-[#e5e7eb] bg-[#f8fafc] px-3 py-2 text-sm outline-none focus:border-[#84cc16]"
                >
                  <option value="">All types</option>
                  {Object.entries(EMP_LABELS).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#6b7280]">Work arrangement</label>
                <select
                  value={arrangement}
                  onChange={(e) => setArrangement(e.target.value)}
                  className="w-full rounded-xl border border-[#e5e7eb] bg-[#f8fafc] px-3 py-2 text-sm outline-none focus:border-[#84cc16]"
                >
                  <option value="">All arrangements</option>
                  {Object.entries(ARR_LABELS).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </div>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#6b7280] hover:text-red-600"
              >
                <X className="h-3.5 w-3.5" aria-hidden />
                Clear filters
              </button>
            )}
          </div>
        )}

        {loading && <p className="text-[#6b7280]">Loading…</p>}
        {error && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        )}

        {!loading && !jobs.length ? (
          <div className="rounded-2xl border border-dashed border-[#e5e7eb] bg-white p-10 text-center">
            <Briefcase className="mx-auto h-10 w-10 text-[#9ca3af]" aria-hidden />
            <p className="mt-3 text-sm text-[#6b7280]">
              {hasFilters ? 'No jobs match your filters.' : 'No open jobs right now. Check back later.'}
            </p>
          </div>
        ) : null}

        <ul className="space-y-3">
          {jobs.map((j) => (
            <li key={j.id}>
              <Link
                href={`/dashboard/individual/jobs/${j.id}`}
                className="flex flex-col gap-2 rounded-2xl border border-[#e5e7eb] bg-white p-5 shadow-sm transition hover:border-[#d9f99d] hover:shadow-md sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[#1f2937]">{j.title}</p>
                  <p className="text-sm text-[#6b7280]">
                    {j.organizationName}
                    {j.track ? ` · ${j.track.title}` : ''}
                    {j.jobField ? ` · ${j.jobField}` : ''}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#f3f4f6] px-2.5 py-0.5 text-xs font-medium text-[#374151]">
                      {EMP_LABELS[j.employmentType] ?? j.employmentType}
                    </span>
                    <span className="rounded-full bg-[#f3f4f6] px-2.5 py-0.5 text-xs font-medium text-[#374151]">
                      {ARR_LABELS[j.workArrangement] ?? j.workArrangement}
                    </span>
                    {j.location && (
                      <span className="rounded-full bg-[#f3f4f6] px-2.5 py-0.5 text-xs font-medium text-[#374151]">
                        {j.location}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-[#9ca3af]">
                    <Clock className="h-3.5 w-3.5" aria-hidden />
                    {j.isPastDue ? 'Deadline passed' : `Due ${formatDateTime(j.dueAt)}`}
                  </p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#65a30d]">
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
