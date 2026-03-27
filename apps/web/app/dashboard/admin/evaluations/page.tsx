'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type AdminEvaluationListItem = {
  id: string;
  submissionId: string;
  evaluatorId: string | null;
  status: 'PENDING' | 'COMPLETED';
  score: number | null;
  submissionScore: number | null;
  answersScore: number | null;
  feedbackSummary: string | null;
  candidateUserId: string;
  task: { id: string; title: string; difficulty: string; track: { id: string; title: string; slug: string } };
  createdAt: string;
  updatedAt: string;
};

type AdminListEvaluationsResponse = {
  evaluations: AdminEvaluationListItem[];
  limit: number;
  offset: number;
  count: number;
};

export default function AdminEvaluationsDashboard() {
  const { token } = useAuth();

  const [status, setStatus] = useState<string>('ALL');
  const [limit, setLimit] = useState<number>(20);
  const [offset, setOffset] = useState<number>(0);

  const query = useMemo(() => {
    const q: Record<string, string | number> = { limit, offset };
    if (status !== 'ALL') q.status = status;
    return q;
  }, [limit, offset, status]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [evaluations, setEvaluations] = useState<AdminEvaluationListItem[]>([]);
  const [count, setCount] = useState<number>(0);

  // Start evaluation form.
  const [submissionId, setSubmissionId] = useState('');
  const [windowMinutes, setWindowMinutes] = useState<number>(60);
  const [starting, setStarting] = useState(false);

  const loadEvaluations = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const body = await apiRequest<AdminListEvaluationsResponse>('/api/admin/evaluations', { token, query });
      setEvaluations(body.data.evaluations);
      setCount(body.data.count);
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.message || 'Failed to load evaluations');
      setEvaluations([]);
      setCount(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadEvaluations();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, status, limit, offset]);

  const startEvaluation = async () => {
    if (!token) return;
    if (!submissionId.trim()) {
      setError('submissionId is required');
      return;
    }
    setStarting(true);
    setError(null);
    try {
      await apiRequest<unknown>('/api/evaluations', {
        method: 'POST',
        token,
        body: { submissionId: submissionId.trim(), windowMinutes }
      });
      setSubmissionId('');
      await loadEvaluations();
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.code ? `${maybeErr.code}: ${maybeErr.message}` : maybeErr.message);
    } finally {
      setStarting(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <div>
        <h1 className="text-2xl font-semibold">Evaluations</h1>

        <div className="mt-4 border rounded p-4">
          <div className="font-semibold">Start evaluation</div>
          <div className="text-sm text-fg-muted mt-1">
            Create an evaluation for a submitted work. You can then generate questions, score answers, and finalize.
          </div>
          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-sm font-medium" htmlFor="startSubmissionId">
                submissionId
              </label>
              <input
                id="startSubmissionId"
                className="mt-1 w-full border rounded px-3 py-2"
                value={submissionId}
                onChange={(e) => setSubmissionId(e.target.value)}
                placeholder="uuid"
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="windowMinutes">
                windowMinutes
              </label>
              <input
                id="windowMinutes"
                className="mt-1 w-full border rounded px-3 py-2"
                value={windowMinutes}
                type="number"
                min={1}
                max={10080}
                onChange={(e) => setWindowMinutes(Number(e.target.value))}
              />
            </div>

            <button
              type="button"
              disabled={starting}
              onClick={() => void startEvaluation()}
              className="rounded px-4 py-2 bg-brand text-brand-fg disabled:opacity-60"
            >
              {starting ? 'Starting...' : 'Start'}
            </button>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-sm font-medium" htmlFor="evalStatus">
              Status
            </label>
            <select
              id="evalStatus"
              className="mt-1 border rounded px-3 py-2"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="ALL">All</option>
              <option value="PENDING">PENDING</option>
              <option value="COMPLETED">COMPLETED</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="evalLimit">
              Limit
            </label>
            <input
              id="evalLimit"
              type="number"
              className="mt-1 border rounded px-3 py-2"
              value={limit}
              onChange={(e) => setLimit(Number(e.target.value))}
              min={1}
              max={200}
            />
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="evalOffset">
              Offset
            </label>
            <input
              id="evalOffset"
              type="number"
              className="mt-1 border rounded px-3 py-2"
              value={offset}
              onChange={(e) => setOffset(Number(e.target.value))}
              min={0}
            />
          </div>
        </div>

        {loading && <p className="mt-4">Loading...</p>}
        {error && <p className="mt-4 text-red-600">{error}</p>}

        {!loading && !error && (
          <div className="mt-6 border rounded p-4 overflow-auto">
            <div className="text-sm text-fg-muted">Returned {evaluations.length} (count={count})</div>
            <table className="w-full text-sm mt-3">
              <thead>
                <tr className="text-left">
                  <th className="py-2 pr-4">Evaluation</th>
                  <th className="py-2 pr-4">Candidate</th>
                  <th className="py-2 pr-4">Task</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">Score</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {evaluations.length === 0 ? (
                  <tr>
                    <td className="py-3 text-fg-muted" colSpan={6}>
                      No evaluations found.
                    </td>
                  </tr>
                ) : (
                  evaluations.map((e) => (
                    <tr key={e.id} className="border-t border-border">
                      <td className="py-2 pr-4 break-all">{e.id}</td>
                      <td className="py-2 pr-4">{e.candidateUserId}</td>
                      <td className="py-2 pr-4">{e.task.title}</td>
                      <td className="py-2 pr-4">{e.status}</td>
                      <td className="py-2 pr-4">{e.score ?? '-'}</td>
                      <td className="py-2">
                        <Link
                          href={`/dashboard/admin/evaluations/${e.id}`}
                          className="inline-flex items-center justify-center rounded px-3 py-2 bg-brand text-brand-fg text-sm"
                        >
                          Open
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

