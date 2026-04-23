'use client';

import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type AdminJob = {
  id: string;
  title: string;
  status: string;
  dueAt: string;
  createdAt: string;
  applicantCount: number;
  track: { id: string; title: string; slug: string };
  companyUserId: string;
  organizationName: string | null;
  isPastDue: boolean;
};

type ListRes = { jobs: AdminJob[] };

export default function AdminJobPostingsPage() {
  const { token } = useAuth();
  const [jobs, setJobs] = useState<AdminJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<ListRes>('/api/admin/job-postings', { token });
      setJobs(res.data.jobs);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Failed to load');
      setJobs([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (jobId: string) => {
    if (!token) return;
    if (!window.confirm('Delete this job posting and related data? This cannot be undone.')) return;
    setDeleting(jobId);
    setError(null);
    try {
      await apiRequest(`/api/admin/job-postings/${jobId}`, { method: 'DELETE', token });
      await load();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Delete failed');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-fg">Job postings</h1>
          <p className="mt-1 text-sm text-fg-muted">
            Trust & safety only: review job posts and delete content that violates policy. Companies hire and
            publish without admin approval—you do not approve or block normal postings.
          </p>
        </div>

        {loading && <p className="text-fg-muted">Loading…</p>}
        {error && (
          <p className="rounded-xl border border-red-200 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {error}
          </p>
        )}

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-border bg-elevated/40 text-xs uppercase text-fg-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Company</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Due</th>
                <th className="px-4 py-3 font-medium">Applicants</th>
                <th className="px-4 py-3 font-medium w-24" />
              </tr>
            </thead>
            <tbody>
              {jobs.map((j) => (
                <tr key={j.id} className="border-b border-border/60 last:border-0">
                  <td className="px-4 py-3 font-medium text-fg">{j.title}</td>
                  <td className="px-4 py-3 text-fg-muted">{j.organizationName ?? j.companyUserId}</td>
                  <td className="px-4 py-3 text-fg-muted">
                    {j.status}
                    {j.isPastDue && j.status === 'ACTIVE' ? ' (due passed)' : ''}
                  </td>
                  <td className="px-4 py-3 text-fg-muted">
                    {formatDateTime(j.dueAt)}
                  </td>
                  <td className="px-4 py-3 text-fg-muted">{j.applicantCount}</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      disabled={deleting === j.id}
                      onClick={() => void remove(j.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      {deleting === j.id ? '…' : 'Delete'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!loading && jobs.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-fg-muted">No job postings yet.</p>
          ) : null}
        </div>
      </div>
    </RoleGuard>
  );
}
