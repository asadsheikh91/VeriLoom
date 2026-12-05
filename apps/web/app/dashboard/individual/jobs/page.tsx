'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ChevronRight, SlidersHorizontal, X } from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';
import { CardList, EmptyState, PageHeader, Tag } from '@/components/ui/primitives';
import { cn } from '@/lib/cn';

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
      <div className="mx-auto w-full max-w-[1080px] space-y-6">
        <PageHeader
          eyebrow="Challenges"
          title={
            <>
              Build something <em>real.</em>
            </>
          }
          lede="Open a challenge to read the full brief and the edge cases we'll probe, then submit before the deadline."
          actions={
            <button type="button" onClick={() => setShowFilters((f) => !f)} className="btn-ghost">
              <SlidersHorizontal className="h-4 w-4" aria-hidden />
              {showFilters ? 'Hide filters' : 'Filters'}
              {hasFilters ? <span className="h-1.5 w-1.5 rounded-full bg-moss-2" aria-hidden /> : null}
            </button>
          }
        />

        {showFilters && (
          <div className="card p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="filter-location" className="label-skill">Location</label>
                <input id="filter-location" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Remote, New York…" className="input-skill" />
              </div>
              <div>
                <label htmlFor="filter-category" className="label-skill">Category</label>
                <input id="filter-category" value={jobField} onChange={(e) => setJobField(e.target.value)} placeholder="Weather, Books, Science…" className="input-skill" />
              </div>
              <div>
                <label htmlFor="filter-type" className="label-skill">Employment type</label>
                <select id="filter-type" value={empType} onChange={(e) => setEmpType(e.target.value)} className="input-skill">
                  <option value="">All types</option>
                  {Object.entries(EMP_LABELS).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="filter-arrangement" className="label-skill">Work arrangement</label>
                <select id="filter-arrangement" value={arrangement} onChange={(e) => setArrangement(e.target.value)} className="input-skill">
                  <option value="">All arrangements</option>
                  {Object.entries(ARR_LABELS).map(([v, l]) => (
                    <option key={v} value={v}>{l}</option>
                  ))}
                </select>
              </div>
            </div>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-3 hover:text-ink">
                <X className="h-3.5 w-3.5" aria-hidden />
                Clear filters
              </button>
            )}
          </div>
        )}

        {loading && <p className="text-[13.5px] text-ink-3">Loading…</p>}
        {error && <p className="rounded-lg border border-danger/40 bg-red-50 px-4 py-3 text-sm text-danger" role="alert">{error}</p>}

        {!loading && !jobs.length ? (
          <EmptyState
            title="No challenges match"
            body={hasFilters ? 'Try clearing a filter.' : 'No open challenges right now. Check back soon.'}
          />
        ) : null}

        <CardList>
          {jobs.map((j) => (
            <li key={j.id}>
              <Link
                href={`/dashboard/individual/jobs/${j.id}`}
                className={cn(
                  'group flex items-center justify-between gap-6 px-5 py-5 transition-colors hover:bg-paper',
                  j.isPastDue && 'opacity-60',
                )}
              >
                <div className="min-w-0">
                  <h2 className="text-[17px] font-semibold leading-snug text-ink">{j.title}</h2>
                  <p className="mt-1 text-[13.5px] text-ink-3">
                    {j.organizationName}
                    {j.jobField ? ` · ${j.jobField}` : ''}
                    {j.location ? ` · ${j.location}` : ''}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <Tag>{EMP_LABELS[j.employmentType] ?? j.employmentType}</Tag>
                    <Tag>{ARR_LABELS[j.workArrangement] ?? j.workArrangement}</Tag>
                    {j.applicantCount > 0 ? <Tag tone="info">{j.applicantCount} applied</Tag> : null}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <span className="hidden text-right text-[13px] text-ink-3 sm:block">
                    {j.isPastDue ? 'Closed' : <>Due<br />{formatDateTime(j.dueAt)}</>}
                  </span>
                  <ChevronRight className="h-4 w-4 text-ink-4 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                </div>
              </Link>
            </li>
          ))}
        </CardList>
      </div>
    </RoleGuard>
  );
}
