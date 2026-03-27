'use client';

import { useEffect, useState } from 'react';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/providers/AuthProvider';

type SkillProfile = {
  id: string;
  track: { id: string; title: string; slug: string };
  verifiedLevel: 'UNVERIFIED' | 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  averageScore: number | null;
  completedTaskCount: number;
  lastEvaluatedAt: string | null;
};

export default function IndividualSkillsDashboard() {
  const { token } = useAuth();
  const [profiles, setProfiles] = useState<SkillProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshingTrackId, setRefreshingTrackId] = useState<string | null>(null);

  const loadProfiles = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const body = await apiRequest<SkillProfile[]>('/api/skill-profiles/me', { token });
      setProfiles(body.data);
    } catch (err) {
      const e = err as Error;
      setError(e.message || 'Failed to load skill profiles');
      setProfiles([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProfiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const refreshTrack = async (trackId: string) => {
    if (!token) return;
    setRefreshingTrackId(trackId);
    try {
      await apiRequest<unknown>(`/api/skill-profiles/refresh/${trackId}`, { method: 'POST', token });
      await loadProfiles();
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.message || 'Failed to refresh');
    } finally {
      setRefreshingTrackId(null);
    }
  };

  return (
    <RoleGuard allowedRoles={['INDIVIDUAL']}>
      <div>
        <h1 className="text-2xl font-semibold">Skill Profiles</h1>
        <p className="text-sm text-fg-muted mt-2">Track your verification level and performance across skill tracks.</p>

        {loading && <p className="mt-4">Loading...</p>}
        {error && <p className="mt-4 text-red-600">{error}</p>}

        {!loading && !error && (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {profiles.length === 0 && <p className="text-sm text-fg-muted">No skill profiles yet.</p>}
            {profiles.map((p) => (
              <div key={p.id} className="border rounded p-4">
                <div className="font-semibold">{p.track.title}</div>
                <div className="text-sm text-fg-muted mt-1">
                  Verified: <span className="font-medium">{p.verifiedLevel}</span>
                </div>
                <div className="text-sm text-fg mt-2">
                  Avg score: {p.averageScore ?? '-'} • Completed tasks: {p.completedTaskCount}
                </div>
                {p.lastEvaluatedAt && <div className="text-xs text-fg-subtle mt-1">Last evaluated: {p.lastEvaluatedAt}</div>}

                <div className="mt-3">
                  <button
                    type="button"
                    disabled={refreshingTrackId === p.track.id}
                    onClick={() => void refreshTrack(p.track.id)}
                    className="rounded px-3 py-2 bg-muted-bg border border-border hover:bg-brand-soft/50 text-sm"
                  >
                    {refreshingTrackId === p.track.id ? 'Refreshing...' : 'Refresh'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

