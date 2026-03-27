'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';

type Track = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
};

export default function IndividualTracksPage() {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    void apiRequest<Track[]>('/api/tracks')
      .then((body) => setTracks(body.data))
      .catch((err) => {
        const e = err as Error;
        setError(e.message || 'Failed to fetch tracks');
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h1 className="text-2xl font-semibold">Tracks</h1>
      <p className="text-sm text-fg-muted mt-2">Browse skill tracks and pick a track to see tasks.</p>

      {loading && <p className="mt-4">Loading...</p>}
      {error && <p className="mt-4 text-red-600">{error}</p>}

      {!loading && !error && (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {tracks.map((t) => (
            <div key={t.id} className="border rounded p-4">
              <div className="font-medium">{t.title}</div>
              {t.description && <div className="text-sm text-fg-muted mt-1">{t.description}</div>}
              <div className="mt-3">
                <Link
                  href={`/dashboard/individual/tasks?trackId=${encodeURIComponent(t.id)}`}
                  className="inline-flex items-center justify-center rounded px-3 py-2 bg-brand text-brand-fg text-sm"
                >
                  View tasks
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

