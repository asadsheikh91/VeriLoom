'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/providers/AuthProvider';
import { CardList, PageHeader, SectionHead, StatStrip } from '@/components/ui/primitives';

type Track = { id: string; title: string; slug: string; description?: string | null };

/** The admin list endpoints return either an array or `{ <something>: [...] }`; count whichever it is. */
const countOf = (data: unknown): number => {
  if (Array.isArray(data)) return data.length;
  if (data && typeof data === 'object') {
    const arr = Object.values(data as Record<string, unknown>).find(Array.isArray);
    if (Array.isArray(arr)) return arr.length;
  }
  return 0;
};

const QUEUES = [
  {
    href: '/dashboard/admin/job-evaluations',
    title: 'Interview review',
    body: 'Approve or deny the AI-generated interview questions before candidates see them.',
  },
  {
    href: '/dashboard/admin/job-evaluations/requests',
    title: 'Candidate requests',
    body: 'Reschedule and re-evaluation requests waiting on a decision.',
  },
  {
    href: '/dashboard/admin/job-postings',
    title: 'Challenges',
    body: 'Review published challenges and remove anything that breaks policy.',
  },
  {
    href: '/dashboard/admin/users',
    title: 'Users',
    body: 'Suspend or remove accounts for trust and safety.',
  },
];

export default function AdminDashboardHome() {
  const { token } = useAuth();

  const [reviews, setReviews] = useState<number | null>(null);
  const [requests, setRequests] = useState<number | null>(null);
  const [failed, setFailed] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [tracks, setTracks] = useState<Track[]>([]);
  const [trackId, setTrackId] = useState<string>('');
  const [userId, setUserId] = useState<string>('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!token) return;
    let live = true;
    void (async () => {
      const [r, q, f, t] = await Promise.allSettled([
        apiRequest<unknown>('/api/admin/job-evaluations/pending-reviews', { token, timeoutMs: 8000 }),
        apiRequest<unknown>('/api/admin/job-evaluation-requests', { token, timeoutMs: 8000 }),
        apiRequest<unknown>('/api/admin/job-evaluations/failed', { token, timeoutMs: 8000 }),
        apiRequest<Track[]>('/api/tracks', { timeoutMs: 8000 }),
      ]);
      if (!live) return;
      setReviews(r.status === 'fulfilled' ? countOf(r.value.data) : 0);
      setRequests(q.status === 'fulfilled' ? countOf(q.value.data) : 0);
      setFailed(f.status === 'fulfilled' ? countOf(f.value.data) : 0);
      if (t.status === 'fulfilled') {
        setTracks(t.value.data);
        if (t.value.data[0]?.id) setTrackId(t.value.data[0].id);
      }
    })();
    return () => {
      live = false;
    };
  }, [token]);

  const refreshSkillProfile = async () => {
    if (!token) return;
    if (!userId.trim() || !trackId) {
      setError('Provide both a user id and a track.');
      return;
    }
    setRefreshing(true);
    setError(null);
    try {
      await apiRequest<unknown>(`/api/admin/skill-profiles/refresh/${userId.trim()}/${trackId}`, {
        method: 'POST',
        token,
      });
    } catch (err) {
      const e = err as ApiClientError;
      setError(e.code ? `${e.code}: ${e.message}` : e.message);
    } finally {
      setRefreshing(false);
    }
  };

  const fmt = (n: number | null) => (n === null ? '–' : n);

  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <div className="mx-auto w-full max-w-[1080px] space-y-10">
        <PageHeader
          eyebrow="Admin"
          title={
            <>
              Keep the <em>pipeline</em> honest.
            </>
          }
          lede="Everything a person still has to look at: interview questions before they go live, requests from candidates, and scorings that failed."
        />

        <StatStrip
          stats={[
            { label: 'Interviews to review', value: fmt(reviews), hint: reviews ? 'waiting on you' : 'queue is empty' },
            { label: 'Candidate requests', value: fmt(requests) },
            { label: 'Failed scorings', value: fmt(failed), hint: failed ? 'retry from the review page' : 'none' },
            { label: 'Tracks', value: tracks.length || '–', hint: 'API categories' },
          ]}
        />

        <section>
          <SectionHead title="Queues" />
          <CardList>
            {QUEUES.map((q) => (
              <li key={q.href}>
                <Link
                  href={q.href}
                  className="group flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-paper"
                >
                  <div>
                    <p className="text-[15.5px] font-semibold text-ink">{q.title}</p>
                    <p className="mt-0.5 text-[13.5px] text-ink-3">{q.body}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-ink-4 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                </Link>
              </li>
            ))}
          </CardList>
        </section>

        <section>
          <SectionHead title="Maintenance" />
          <div className="card grid gap-6 p-6 md:grid-cols-[1fr_1.2fr]">
            <div>
              <p className="text-[15.5px] font-semibold text-ink">Refresh a skill profile</p>
              <p className="mt-1 text-[14px] leading-relaxed text-ink-3">
                Recompute a candidate&apos;s skill profile for one track. Only needed if scores were changed by hand.
              </p>
            </div>
            <div className="space-y-4">
              <div>
                <label className="label-skill" htmlFor="refreshUserId">User id</label>
                <input id="refreshUserId" className="input-skill" value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="uuid" />
              </div>
              <div>
                <label className="label-skill" htmlFor="refreshTrackId">Track</label>
                <select id="refreshTrackId" className="input-skill" value={trackId} onChange={(e) => setTrackId(e.target.value)}>
                  {tracks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>
              {error && <p className="text-sm text-danger" role="alert">{error}</p>}
              <button type="button" onClick={() => void refreshSkillProfile()} disabled={refreshing} className="btn-ink">
                {refreshing ? 'Refreshing…' : 'Refresh profile'}
              </button>
            </div>
          </div>
        </section>
      </div>
    </RoleGuard>
  );
}
