'use client';

import Link from 'next/link';
import { formatDateTime } from '@/lib/format-date';
import type { JobPerformanceRow } from '@/types/company-dashboard';

const STATUS_OPTIONS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PAUSED', label: 'Paused' },
  { value: 'ARCHIVED', label: 'Archived' }
] as const;

export function JobPerformanceTable({
  jobs,
  onStatusChange
}: {
  jobs: JobPerformanceRow[];
  onStatusChange?: (jobId: string, status: 'ACTIVE' | 'PAUSED' | 'ARCHIVED') => void;
}) {
  if (!jobs.length) {
    return (
      <section className="rounded-2xl border border-[#e5e7eb] bg-white p-6 text-sm text-[#6b7280] shadow-sm">
        No job data yet.
      </section>
    );
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-[#e5e7eb] bg-white shadow-sm">
      <div className="border-b border-[#e5e7eb] px-5 py-4">
        <h2 className="text-lg font-bold text-[#1f2937]">Job performance</h2>
        <p className="mt-1 text-sm text-[#6b7280]">Per-role funnel signals and outcomes.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] text-left text-sm">
          <thead className="border-b border-[#e5e7eb] bg-[#f9fafb] text-xs font-semibold uppercase tracking-wide text-[#6b7280]">
            <tr>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Track</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3">Applicants</th>
              <th className="px-4 py-3">Attempts</th>
              <th className="px-4 py-3">Avg score</th>
              <th className="px-4 py-3">Views</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Submissions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f3f4f6]">
            {jobs.map((j) => (
              <tr key={j.id} className="hover:bg-[#fafafa]">
                <td className="px-4 py-3 font-medium text-[#1f2937]">{j.title}</td>
                <td className="px-4 py-3 text-[#6b7280]">{j.track.title}</td>
                <td className="px-4 py-3 text-[#6b7280]">
                  {formatDateTime(j.dueAt)}
                </td>
                <td className="px-4 py-3 text-[#6b7280]">{j.applicants}</td>
                <td className="px-4 py-3 text-[#6b7280]">{j.taskAttempts}</td>
                <td className="px-4 py-3 text-[#6b7280]">{j.averageScore ?? '—'}</td>
                <td className="px-4 py-3 text-[#6b7280]">{j.viewCount}</td>
                <td className="px-4 py-3">
                  {j.status === 'EXPIRED' ? (
                    <span className="text-xs font-semibold text-amber-800">Expired</span>
                  ) : onStatusChange ? (
                    <select
                      value={j.status === 'EXPIRED' ? 'ARCHIVED' : j.status}
                      onChange={(e) =>
                        onStatusChange(j.id, e.target.value as 'ACTIVE' | 'PAUSED' | 'ARCHIVED')
                      }
                      className="rounded-lg border border-[#e5e7eb] bg-white px-2 py-1 text-xs font-medium text-[#374151]"
                    >
                      {STATUS_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs text-[#6b7280]">{j.status}</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <Link
                    href={`/dashboard/company/jobs/${j.id}/submissions`}
                    className="text-xs font-semibold text-[#65a30d] hover:underline"
                  >
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
