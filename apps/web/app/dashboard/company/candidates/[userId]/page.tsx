'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type CandidateDetailResponse = {
  candidate: {
    id: string;
    clerkUserId: string;
    username: string | null;
    profile: null | {
      fullName: string;
      headline: string | null;
      bio: string | null;
      githubUrl: string | null;
      portfolioUrl: string | null;
      linkedinUrl: string | null;
    };
  };
  skillProfiles: Array<{
    track: { id: string; title: string; slug: string };
    verifiedLevel: 'UNVERIFIED' | 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
    averageScore: number | null;
    completedTaskCount: number;
    lastEvaluatedAt: string | null;
    updatedAt: string;
  }>;
  evaluatedSubmissionsSummary: {
    totalEvaluatedTasks: number;
    perTrack: Array<{
      track: { id: string; title: string; slug: string };
      completedTaskCount: number;
      averageScore: number | null;
      lastEvaluatedAt: string | null;
      verifiedLevel: 'UNVERIFIED' | 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
    }>;
    recent: Array<{
      evaluationId: string;
      score: number | null;
      evaluatedAt: string;
      submissionId: string;
      task: {
        id: string;
        title: string;
        difficulty: string;
        track: { id: string; title: string; slug: string };
      };
    }>;
  };
};

export default function CompanyCandidateDetailPage({ params }: { params: { userId: string } }) {
  const { token } = useAuth();
  const { userId } = params;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<CandidateDetailResponse | null>(null);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setError(null);
    void apiRequest<CandidateDetailResponse>(`/api/company/candidates/${userId}`, { token })
      .then((body) => setData(body.data))
      .catch((err) => {
        const e = err as Error;
        setError(e.message || 'Failed to load candidate');
        setData(null);
      })
      .finally(() => setLoading(false));
  }, [token, userId]);

  return (
    <RoleGuard allowedRoles={['COMPANY']}>
      <div>
        <Link href="/dashboard/company/candidates" className="text-sm underline">
          Back to candidates
        </Link>

        {loading && <p className="mt-4">Loading...</p>}
        {error && <p className="mt-4 text-red-600">{error}</p>}

        {!loading && !error && data && (
          <div className="mt-6 space-y-5">
            <div className="border rounded p-4">
              <div className="font-semibold">Candidate</div>
              <div className="text-sm text-fg-muted mt-2">
                {data.candidate.profile?.fullName ?? data.candidate.username ?? data.candidate.clerkUserId}
              </div>
              <div className="text-sm text-fg-muted mt-2">
                {data.candidate.profile?.headline ?? ''}
              </div>
              {data.candidate.profile?.githubUrl && (
                <div className="text-sm text-fg mt-2">
                  GitHub: {data.candidate.profile.githubUrl}
                </div>
              )}
            </div>

            <div className="border rounded p-4">
              <div className="font-semibold">Skill profiles</div>
              <div className="text-sm text-fg-muted mt-2">
                Total evaluated tasks: {data.evaluatedSubmissionsSummary.totalEvaluatedTasks}
              </div>

              <div className="mt-4 space-y-3">
                {data.skillProfiles.length === 0 && (
                  <p className="text-sm text-fg-muted">No evaluated skill profiles yet.</p>
                )}
                {data.skillProfiles.map((p) => (
                  <div key={p.track.id} className="border rounded p-3">
                    <div className="font-medium">{p.track.title}</div>
                    <div className="text-sm text-fg-muted mt-1">
                      Verified: {p.verifiedLevel} • Avg {p.averageScore ?? '-'} • Completed {p.completedTaskCount}
                    </div>
                    {p.lastEvaluatedAt && (
                      <div className="text-xs text-fg-subtle mt-1">Last evaluated: {p.lastEvaluatedAt}</div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="border rounded p-4">
              <div className="font-semibold">Recent evaluated submissions</div>
              <div className="mt-3 space-y-2">
                {data.evaluatedSubmissionsSummary.recent.length === 0 && (
                  <p className="text-sm text-fg-muted">No recent evaluations.</p>
                )}
                {data.evaluatedSubmissionsSummary.recent.map((r) => (
                  <div key={r.evaluationId} className="flex items-start justify-between gap-4 border rounded p-3">
                    <div>
                      <div className="font-medium">{r.task.title}</div>
                      <div className="text-sm text-fg-muted mt-1">
                        Track: {r.task.track.title} • Difficulty: {r.task.difficulty}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm text-fg-muted">Score</div>
                      <div className="font-semibold">{r.score ?? '-'}</div>
                      <div className="text-xs text-fg-subtle mt-1">{r.evaluatedAt}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

