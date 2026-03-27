'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { apiRequest } from '@/lib/api-client';
import { RoleGuard } from '@/components/guards/RoleGuard';

type TaskListItem = {
  id: string;
  trackId: string;
  title: string;
  slug: string;
  description: string;
  difficulty: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  createdAt: string;
  updatedAt: string;
};

const DIFFICULTY_OPTIONS: Array<TaskListItem['difficulty'] | 'ALL'> = ['ALL', 'BEGINNER', 'INTERMEDIATE', 'ADVANCED'];

export default function IndividualTasksDashboard() {
  const searchParams = useSearchParams();
  const trackId = searchParams.get('trackId') ?? undefined;
  const queryDifficulty = searchParams.get('difficulty') ?? 'ALL';

  const [difficulty, setDifficulty] = useState<string>(queryDifficulty);
  const [tasks, setTasks] = useState<TaskListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useMemo(() => {
    const q: Record<string, string> = {};
    if (trackId) q.trackId = trackId;
    if (difficulty !== 'ALL') q.difficulty = difficulty;
    return q;
  }, [difficulty, trackId]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const run = async () => {
      try {
        const body = await apiRequest<TaskListItem[]>('/api/tasks', {
          query
        });
        setTasks(body.data);
      } catch (err) {
        const e = err as Error;
        setError(e.message || 'Failed to load tasks');
        setTasks([]);
      } finally {
        setLoading(false);
      }
    };

    void run();
  }, [query]);

  return (
    <RoleGuard allowedRoles={['INDIVIDUAL']}>
      <div>
        <h1 className="text-2xl font-semibold">Tasks</h1>
        <p className="text-sm text-fg-muted mt-2">Filter tasks by track and difficulty, then start a submission.</p>

        <div className="mt-4 flex flex-wrap gap-3 items-center">
          <label className="text-sm text-fg">
            Difficulty
            <select
              className="ml-2 border rounded px-2 py-1"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
            >
              {DIFFICULTY_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d === 'ALL' ? 'All' : d}
                </option>
              ))}
            </select>
          </label>
        </div>

        {loading && <p className="mt-4">Loading...</p>}
        {error && <p className="mt-4 text-red-600">{error}</p>}

        {!loading && !error && (
          <div className="mt-6 space-y-3">
            {tasks.length === 0 && <p className="text-sm text-fg-muted">No tasks found.</p>}
            {tasks.map((t) => (
              <div key={t.id} className="border rounded p-4 flex items-start justify-between gap-4">
                <div>
                  <div className="font-semibold">{t.title}</div>
                  <div className="text-sm text-fg-muted mt-1">
                    {t.difficulty} • {t.status}
                  </div>
                  <div className="text-sm text-fg mt-2">{t.description}</div>
                </div>
                <div>
                  <Link
                    href={`/dashboard/individual/tasks/${t.id}`}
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

