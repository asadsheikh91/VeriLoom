'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { apiRequest } from '@/lib/api-client';
import { useAuth } from '@/providers/AuthProvider';
import { formatDateTime } from '@/lib/format-date';

type SubmissionListItem = {
  id: string;
  taskId: string;
  attemptNumber: number;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'WITHDRAWN';
  repoUrl: string | null;
  startedAt: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export default function IndividualSubmissionsDashboard() {
  const { token } = useAuth();
  const [submissions, setSubmissions] = useState<SubmissionListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setError(null);
    void apiRequest<SubmissionListItem[]>('/api/submissions/me', { token })
      .then((body) => setSubmissions(body.data))
      .catch((err) => {
        const e = err as Error;
        setError(e.message || 'Failed to load submissions');
        setSubmissions([]);
      })
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <RoleGuard allowedRoles={['INDIVIDUAL']}>
      <div>
        <h1 className="text-2xl font-semibold">My Submissions</h1>
        <p className="text-sm text-fg-muted mt-2">Track submission status and answer evaluation questions when available.</p>

        {loading && <p className="mt-4">Loading...</p>}
        {error && <p className="mt-4 text-red-600">{error}</p>}

        {!loading && !error && (
          <div className="mt-6 space-y-3">
            {submissions.length === 0 && <p className="text-sm text-fg-muted">No submissions yet.</p>}
            {submissions.map((s) => (
              <div key={s.id} className="border rounded p-4 flex items-start justify-between gap-4">
                <div>
                  <div className="font-medium">
                    Submission #{s.attemptNumber}
                    <span
                      className={`ml-3 inline-flex rounded px-2 py-0.5 text-xs ${
                        s.status === 'SUBMITTED'
                          ? 'bg-green-100 text-green-800'
                          : s.status === 'IN_PROGRESS'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-muted-bg text-fg'
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>
                  <div className="text-sm text-fg-muted mt-1">{s.repoUrl ?? 'No repo URL'}</div>
                  <div className="text-xs text-fg-muted mt-1">
                    {s.submittedAt
                      ? `Submitted ${formatDateTime(s.submittedAt)}`
                      : s.startedAt
                      ? `Started ${formatDateTime(s.startedAt)}`
                      : `Created ${formatDateTime(s.createdAt)}`}
                  </div>
                </div>
                <div>
                  <Link
                    href={`/dashboard/individual/submissions/${s.id}`}
                    className="inline-flex items-center justify-center rounded px-3 py-2 bg-brand text-brand-fg text-sm"
                  >
                    View
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

