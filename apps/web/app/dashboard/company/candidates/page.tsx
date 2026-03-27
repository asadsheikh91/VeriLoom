'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/providers/AuthProvider';

type Track = { id: string; title: string; slug: string; description?: string | null };

type CandidateListItem = {
  user: { id: string; clerkUserId: string; username: string | null; fullName: string | null; headline: string | null };
  track: { id: string; title: string; slug: string };
  verifiedLevel: 'UNVERIFIED' | 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  averageScore: number | null;
  completedTaskCount: number;
  lastEvaluatedAt: string | null;
};

type ListCandidatesResponse = { candidates: CandidateListItem[]; count: number };

export default function CompanyCandidatesDashboard() {
  const { token } = useAuth();

  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [candidates, setCandidates] = useState<CandidateListItem[]>([]);
  const [count, setCount] = useState<number>(0);

  const [trackId, setTrackId] = useState<string>('');
  const [verifiedLevel, setVerifiedLevel] = useState<string>('ALL');
  const [minScore, setMinScore] = useState<string>('');

  const verifiedLevelOptions = ['ALL', 'UNVERIFIED', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

  const query = useMemo(() => {
    const q: Record<string, string | number> = {};
    if (trackId) q.trackId = trackId;
    if (verifiedLevel !== 'ALL') q.verifiedLevel = verifiedLevel;
    if (minScore.trim()) q.minScore = Number(minScore);
    return q;
  }, [minScore, trackId, verifiedLevel]);

  const loadTracks = async () => {
    const body = await apiRequest<Track[]>('/api/tracks');
    setTracks(body.data);
  };

  const loadCandidates = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const body = await apiRequest<ListCandidatesResponse>('/api/company/candidates', { token, query });
      setCandidates(body.data.candidates);
      setCount(body.data.count);
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.message || 'Failed to load candidates');
      setCandidates([]);
      setCount(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void (async () => {
      try {
        await loadTracks();
      } catch {
        // ignore track loading failure; candidate loading can still work
      }
      await loadCandidates();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <RoleGuard allowedRoles={['COMPANY']}>
      <div>
        <h1 className="text-2xl font-semibold">Candidates</h1>
        <p className="text-sm text-fg-muted mt-2">Filter candidates by track, verified skill level, and minimum score.</p>

        <div className="mt-4 flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-sm font-medium" htmlFor="trackId">
              Track
            </label>
            <select
              id="trackId"
              className="mt-1 border rounded px-3 py-2"
              value={trackId}
              onChange={(e) => setTrackId(e.target.value)}
            >
              <option value="">All tracks</option>
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="verifiedLevel">
              Verified level
            </label>
            <select
              id="verifiedLevel"
              className="mt-1 border rounded px-3 py-2"
              value={verifiedLevel}
              onChange={(e) => setVerifiedLevel(e.target.value)}
            >
              {verifiedLevelOptions.map((v) => (
                <option key={v} value={v}>
                  {v === 'ALL' ? 'All levels' : v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="minScore">
              Min score
            </label>
            <input
              id="minScore"
              className="mt-1 border rounded px-3 py-2"
              value={minScore}
              onChange={(e) => setMinScore(e.target.value)}
              placeholder="0 - 100"
            />
          </div>

          <div className="pb-1">
            <button
              type="button"
              onClick={() => void loadCandidates()}
              className="rounded px-4 py-2 bg-brand text-brand-fg text-sm"
            >
              Apply
            </button>
          </div>
        </div>

        {loading && <p className="mt-4">Loading...</p>}
        {error && <p className="mt-4 text-red-600">{error}</p>}

        {!loading && !error && (
          <div className="mt-6">
            <div className="text-sm text-fg-muted">Results: {count}</div>
            <div className="mt-4 space-y-3">
              {candidates.length === 0 && <p className="text-sm text-fg-muted">No candidates found.</p>}
              {candidates.map((c) => (
                <div key={c.user.id} className="border rounded p-4 flex items-start justify-between gap-4">
                  <div>
                    <div className="font-semibold">
                      {c.user.fullName ?? c.user.username ?? c.user.clerkUserId}
                    </div>
                    {c.user.headline && <div className="text-sm text-fg-muted mt-1">{c.user.headline}</div>}
                    <div className="text-sm text-fg mt-2">
                      {c.track.title} • {c.verifiedLevel} • Avg {c.averageScore ?? '-'} • Tasks {c.completedTaskCount}
                    </div>
                  </div>
                  <div>
                    <Link
                      href={`/dashboard/company/candidates/${c.user.id}`}
                      className="inline-flex items-center justify-center rounded px-3 py-2 bg-brand text-brand-fg text-sm"
                    >
                      View
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

