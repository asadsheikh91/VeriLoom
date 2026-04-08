'use client';

import { useEffect, useState } from 'react';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/providers/AuthProvider';

type Track = { id: string; title: string; slug: string; description?: string | null };
type AdminEvaluationsResponse = {
  evaluations: Array<unknown>;
  limit: number;
  offset: number;
  count: number;
};

export default function AdminDashboardHome() {
  const { token } = useAuth();

  const [pendingEvaluations, setPendingEvaluations] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [tracks, setTracks] = useState<Track[]>([]);
  const [trackId, setTrackId] = useState<string>('');
  const [userId, setUserId] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!token) {
      // Avoid permanent loading state while auth token is hydrating.
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    void (async () => {
      const [evaluationsResult, tracksResult] = await Promise.allSettled([
        apiRequest<AdminEvaluationsResponse>('/api/admin/evaluations', {
          token,
          query: { status: 'PENDING' },
          timeoutMs: 8000
        }),
        apiRequest<Track[]>('/api/tracks', { timeoutMs: 8000 })
      ]);

      if (evaluationsResult.status === 'fulfilled') {
        setPendingEvaluations(evaluationsResult.value.data.count);
      } else {
        const maybeErr = evaluationsResult.reason as ApiClientError;
        setPendingEvaluations(0);
        setError(maybeErr.message || 'Failed to load admin evaluations');
      }

      if (tracksResult.status === 'fulfilled') {
        setTracks(tracksResult.value.data);
        if (tracksResult.value.data[0]?.id) setTrackId(tracksResult.value.data[0].id);
      } else {
        const maybeErr = tracksResult.reason as ApiClientError;
        setTracks([]);
        setError((prev) => prev ?? maybeErr.message ?? 'Failed to load tracks');
      }

      setLoading(false);
    })();
  }, [token]);

  const refreshSkillProfile = async () => {
    if (!token) return;
    if (!userId.trim() || !trackId) {
      setError('Please provide both userId and trackId.');
      return;
    }
    setRefreshing(true);
    setError(null);
    try {
      await apiRequest<unknown>(`/api/admin/skill-profiles/refresh/${userId.trim()}/${trackId}`, {
        method: 'POST',
        token
      });
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.code ? `${maybeErr.code}: ${maybeErr.message}` : maybeErr.message);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <div>
        <h1 className="text-2xl font-semibold">Admin Dashboard</h1>
        <p className="text-sm text-fg-muted mt-2">
          Platform tools below; for trust & safety use <strong>Users</strong> (suspend/delete) and{' '}
          <strong>Job postings</strong> (review/delete policy violations).
        </p>

        {loading && <p className="mt-4">Loading...</p>}
        {error && <p className="mt-4 text-red-600">{error}</p>}

        {!loading && !error && (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="border rounded p-4">
              <div className="text-sm text-fg-muted">Pending evaluations</div>
              <div className="text-2xl font-semibold mt-1">{pendingEvaluations}</div>
            </div>

            <div className="border rounded p-4">
              <div className="font-semibold">Refresh skill profile</div>
              <div className="text-sm text-fg-muted mt-1">
                Recompute a user&apos;s skill profile for a specific track.
              </div>

              <div className="mt-4 flex flex-col gap-3">
                <div>
                  <label className="block text-sm font-medium" htmlFor="refreshUserId">
                    userId
                  </label>
                  <input
                    id="refreshUserId"
                    className="mt-1 w-full border rounded px-3 py-2"
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    placeholder="uuid"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium" htmlFor="refreshTrackId">
                    track
                  </label>
                  <select
                    id="refreshTrackId"
                    className="mt-1 w-full border rounded px-3 py-2"
                    value={trackId}
                    onChange={(e) => setTrackId(e.target.value)}
                  >
                    {tracks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  onClick={() => void refreshSkillProfile()}
                  disabled={refreshing}
                  className="rounded px-4 py-2 bg-brand text-brand-fg disabled:opacity-60"
                >
                  {refreshing ? 'Refreshing...' : 'Refresh'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

