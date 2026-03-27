'use client';

import { useEffect, useState } from 'react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type Track = { id: string; title: string; slug: string; description: string | null };

export default function AdminTracksDashboard() {
  const { token } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);

  const [createTitle, setCreateTitle] = useState('');
  const [createSlug, setCreateSlug] = useState('');
  const [createDescription, setCreateDescription] = useState('');

  const [updateTrackId, setUpdateTrackId] = useState('');
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateSlug, setUpdateSlug] = useState('');
  const [updateDescription, setUpdateDescription] = useState('');

  const [saving, setSaving] = useState(false);

  const loadTracks = async () => {
    setLoading(true);
    setError(null);
    try {
      const body = await apiRequest<Track[]>('/api/tracks');
      setTracks(body.data);
      if (!updateTrackId && body.data[0]?.id) setUpdateTrackId(body.data[0].id);
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.message || 'Failed to load tracks');
      setTracks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTracks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const createTrack = async () => {
    if (!token) return;
    setSaving(true);
    setError(null);
    try {
      await apiRequest<unknown>('/api/admin/tracks', {
        method: 'POST',
        token,
        body: {
          title: createTitle,
          slug: createSlug,
          description: createDescription.trim() ? createDescription.trim() : undefined
        }
      });
      setCreateTitle('');
      setCreateSlug('');
      setCreateDescription('');
      await loadTracks();
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.code ? `${maybeErr.code}: ${maybeErr.message}` : maybeErr.message);
    } finally {
      setSaving(false);
    }
  };

  const updateTrack = async () => {
    if (!token || !updateTrackId) return;
    setSaving(true);
    setError(null);
    try {
      await apiRequest<unknown>(`/api/admin/tracks/${updateTrackId}`, {
        method: 'PATCH',
        token,
        body: {
          title: updateTitle.trim() ? updateTitle.trim() : undefined,
          slug: updateSlug.trim() ? updateSlug.trim() : undefined,
          description: updateDescription.trim() ? updateDescription.trim() : undefined
        }
      });
      setUpdateTitle('');
      setUpdateSlug('');
      setUpdateDescription('');
      await loadTracks();
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.code ? `${maybeErr.code}: ${maybeErr.message}` : maybeErr.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <div>
        <h1 className="text-2xl font-semibold">Tracks</h1>
        <p className="text-sm text-fg-muted mt-2">Admin CRUD for skill tracks.</p>

        {loading && <p className="mt-4">Loading...</p>}
        {error && <p className="mt-4 text-red-600">{error}</p>}

        {!loading && !error && (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="border rounded p-4 space-y-3">
              <div className="font-semibold">Create track</div>
              <div>
                <label className="block text-sm font-medium" htmlFor="createTrackTitle">
                  title
                </label>
                <input
                  id="createTrackTitle"
                  className="mt-1 w-full border rounded px-3 py-2"
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium" htmlFor="createTrackSlug">
                  slug
                </label>
                <input
                  id="createTrackSlug"
                  className="mt-1 w-full border rounded px-3 py-2"
                  value={createSlug}
                  onChange={(e) => setCreateSlug(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium" htmlFor="createTrackDesc">
                  description (optional)
                </label>
                <input
                  id="createTrackDesc"
                  className="mt-1 w-full border rounded px-3 py-2"
                  value={createDescription}
                  onChange={(e) => setCreateDescription(e.target.value)}
                />
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => void createTrack()}
                className="rounded px-4 py-2 bg-brand text-brand-fg disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Create'}
              </button>
            </div>

            <div className="border rounded p-4 space-y-3">
              <div className="font-semibold">Update track</div>
              <div>
                <label className="block text-sm font-medium" htmlFor="updateTrackId">
                  trackId
                </label>
                <select
                  id="updateTrackId"
                  className="mt-1 w-full border rounded px-3 py-2"
                  value={updateTrackId}
                  onChange={(e) => setUpdateTrackId(e.target.value)}
                >
                  {tracks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium" htmlFor="updateTrackTitle">
                  title (optional)
                </label>
                <input
                  id="updateTrackTitle"
                  className="mt-1 w-full border rounded px-3 py-2"
                  value={updateTitle}
                  onChange={(e) => setUpdateTitle(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium" htmlFor="updateTrackSlug">
                  slug (optional)
                </label>
                <input
                  id="updateTrackSlug"
                  className="mt-1 w-full border rounded px-3 py-2"
                  value={updateSlug}
                  onChange={(e) => setUpdateSlug(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium" htmlFor="updateTrackDesc">
                  description (optional)
                </label>
                <input
                  id="updateTrackDesc"
                  className="mt-1 w-full border rounded px-3 py-2"
                  value={updateDescription}
                  onChange={(e) => setUpdateDescription(e.target.value)}
                />
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => void updateTrack()}
                className="rounded px-4 py-2 border border-border disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Update'}
              </button>
            </div>
          </div>
        )}

        {!loading && !error && (
          <div className="mt-6 border rounded p-4">
            <div className="font-semibold">All tracks</div>
            <div className="mt-3 space-y-2">
              {tracks.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-4">
                  <div>
                    <div className="font-medium">{t.title}</div>
                    <div className="text-sm text-fg-muted">{t.slug}</div>
                    {t.description && <div className="text-sm text-fg">{t.description}</div>}
                  </div>
                  <div className="text-xs text-fg-subtle break-all">{t.id}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

