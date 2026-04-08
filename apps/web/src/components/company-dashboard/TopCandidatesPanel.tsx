'use client';

import { useState } from 'react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import type { TopCandidateRow } from '@/types/company-dashboard';

export function TopCandidatesPanel({
  candidates,
  token,
  onShortlistChange
}: {
  candidates: TopCandidateRow[];
  token: string | null;
  onShortlistChange?: () => void;
}) {
  const [error, setError] = useState<string | null>(null);

  const toggleShortlist = async (applicationId: string | null, next: boolean) => {
    if (!token || !applicationId) return;
    setError(null);
    try {
      await apiRequest(`/api/company/job-applications/${applicationId}`, {
        method: 'PATCH',
        token,
        body: { shortlisted: next }
      });
      onShortlistChange?.();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Update failed');
    }
  };

  return (
    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-[#1f2937]">Top candidates</h2>
      <p className="mt-1 text-sm text-[#6b7280]">
        Best evaluation scores tied to your job tracks (with quick shortlist actions).
      </p>
      {error ? (
        <p className="mt-3 text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : null}
      {!candidates.length ? (
        <p className="mt-4 text-sm text-[#6b7280]">
          No evaluated candidates linked to your jobs yet. When candidates complete evaluations on matching
          tracks, they appear here.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {candidates.map((c) => (
            <li
              key={c.userId}
              className="flex flex-col gap-2 rounded-xl border border-[#f3f4f6] bg-[#fafafa] p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-semibold text-[#1f2937]">{c.name}</p>
                <p className="mt-1 truncate text-xs text-[#6b7280]">{c.jobTitle}</p>
                <p className="text-xs text-[#9ca3af]">
                  Task: {c.taskTitle} · Score {c.score}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!c.applicationId}
                  onClick={() => void toggleShortlist(c.applicationId, true)}
                  className="rounded-lg bg-[#84cc16] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
                >
                  Shortlist
                </button>
                <button
                  type="button"
                  disabled={!c.applicationId}
                  onClick={() => void toggleShortlist(c.applicationId, false)}
                  className="rounded-lg border border-[#e5e7eb] px-3 py-1.5 text-xs font-semibold text-[#6b7280] disabled:opacity-40"
                >
                  Unshortlist
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
