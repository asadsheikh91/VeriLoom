'use client';

import { useEffect, useMemo, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type Track = { id: string; title: string; slug: string };

type ComparisonCandidateItem = {
  userId: string;
  track: { id: string; title: string; slug: string };
  verifiedLevel: 'UNVERIFIED' | 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  averageScore: number | null;
  completedTaskCount: number;
  lastEvaluatedAt: string | null;
  source: 'skill_profile' | 'computed_from_evaluations';
};

type CompareResponse = {
  track: { id: string; title: string; slug: string };
  candidates: Array<ComparisonCandidateItem | undefined>;
};

export default function CompanyComparePage() {
  const { token } = useAuth();

  const [tracks, setTracks] = useState<Track[]>([]);
  const [trackId, setTrackId] = useState<string>('');
  const [userIdsInput, setUserIdsInput] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<CompareResponse | null>(null);

  const userIds = useMemo(
    () =>
      userIdsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [userIdsInput]
  );

  useEffect(() => {
    void (async () => {
      const body = await apiRequest<Track[]>('/api/tracks');
      setTracks(body.data);
      if (body.data[0]?.id && !trackId) setTrackId(body.data[0].id);
    })().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runCompare = async () => {
    if (!token) return;
    setError(null);
    setLoading(true);
    setData(null);
    try {
      if (!trackId) throw new Error('Please select a track');
      if (userIds.length === 0) throw new Error('Please enter at least one candidate userId');

      const body = await apiRequest<CompareResponse>('/api/company/candidates/compare', {
        token,
        query: {
          trackId,
          userIds: userIdsInput
        }
      });
      setData(body.data);
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.code ? `${maybeErr.code}: ${maybeErr.message}` : maybeErr.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['COMPANY']}>
      <div>
        <h1 className="text-2xl font-semibold">Compare Candidates</h1>
        <p className="text-sm text-fg-muted mt-2">
          Enter candidate user IDs (comma-separated) and select a track to compare skill verification.
        </p>

        <div className="mt-4 flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-sm font-medium" htmlFor="compareTrackId">
              Track
            </label>
            <select
              id="compareTrackId"
              className="mt-1 border rounded px-3 py-2"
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

          <div className="min-w-[340px]">
            <label className="block text-sm font-medium" htmlFor="userIdsInput">
              Candidate userIds
            </label>
            <input
              id="userIdsInput"
              className="mt-1 w-full border rounded px-3 py-2"
              value={userIdsInput}
              onChange={(e) => setUserIdsInput(e.target.value)}
              placeholder="uuid1,uuid2,uuid3"
            />
          </div>

          <div className="pb-1">
            <button
              type="button"
              disabled={loading}
              onClick={() => void runCompare()}
              className="rounded px-4 py-2 bg-brand text-brand-fg text-sm disabled:opacity-60"
            >
              {loading ? 'Comparing...' : 'Compare'}
            </button>
          </div>
        </div>

        {error && <p className="mt-4 text-red-600">{error}</p>}

        {data && (
          <div className="mt-6 border rounded p-4">
            <div className="font-semibold">Track: {data.track.title}</div>
            <div className="mt-3 overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left">
                    <th className="py-2 pr-4">Metric</th>
                    {data.candidates.map((c, idx) => (
                      <th key={idx} className="py-2 pr-4">
                        {c ? (c.userId.length > 10 ? `${c.userId.slice(0, 10)}…` : c.userId) : 'N/A'}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="py-2 pr-4 text-fg-muted">Verified level</td>
                    {data.candidates.map((c, idx) => (
                      <td key={idx} className="py-2 pr-4">{c?.verifiedLevel ?? '-'}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 text-fg-muted">Avg score</td>
                    {data.candidates.map((c, idx) => (
                      <td key={idx} className="py-2 pr-4">{c?.averageScore ?? '-'}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 text-fg-muted">Completed tasks</td>
                    {data.candidates.map((c, idx) => (
                      <td key={idx} className="py-2 pr-4">{c?.completedTaskCount ?? '-'}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 text-fg-muted">Source</td>
                    {data.candidates.map((c, idx) => (
                      <td key={idx} className="py-2 pr-4">{c?.source ?? '-'}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2 pr-4 text-fg-muted">Last evaluated</td>
                    {data.candidates.map((c, idx) => (
                      <td key={idx} className="py-2 pr-4">{c?.lastEvaluatedAt ?? '-'}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

