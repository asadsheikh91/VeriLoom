'use client';

import { useEffect, useState } from 'react';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/providers/AuthProvider';

export default function AdminTasksDashboard() {
  const { token } = useAuth();

  type Track = { id: string; title: string; slug: string };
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

  const [tracks, setTracks] = useState<Track[]>([]);
  const [loadingTracks, setLoadingTracks] = useState(true);
  const [tracksError, setTracksError] = useState<string | null>(null);

  const [tasks, setTasks] = useState<TaskListItem[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);

  // Create
  const [createTrackId, setCreateTrackId] = useState('');
  const [createTitle, setCreateTitle] = useState('');
  const [createSlug, setCreateSlug] = useState('');
  const [createDescription, setCreateDescription] = useState('');
  const [createDifficulty, setCreateDifficulty] = useState<TaskListItem['difficulty']>('BEGINNER');
  const [createInstructions, setCreateInstructions] = useState('');
  const [createExpectedOutput, setCreateExpectedOutput] = useState('');
  const [createStatus, setCreateStatus] = useState<TaskListItem['status']>('DRAFT');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Update
  const [updateTaskId, setUpdateTaskId] = useState('');
  const [updateTitle, setUpdateTitle] = useState('');
  const [updateSlug, setUpdateSlug] = useState('');
  const [updateDescription, setUpdateDescription] = useState('');
  const [updateDifficulty, setUpdateDifficulty] = useState<TaskListItem['difficulty'] | ''>('');
  const [updateInstructions, setUpdateInstructions] = useState('');
  const [updateExpectedOutput, setUpdateExpectedOutput] = useState('');
  const [updateStatus, setUpdateStatus] = useState<TaskListItem['status'] | ''>('');

  const loadTracks = async () => {
    setLoadingTracks(true);
    setTracksError(null);
    try {
      const body = await apiRequest<Track[]>('/api/tracks');
      setTracks(body.data);
      if (!createTrackId && body.data[0]?.id) setCreateTrackId(body.data[0].id);
    } catch (err) {
      const e = err as ApiClientError;
      setTracksError(e.message || 'Failed to load tracks');
      setTracks([]);
    } finally {
      setLoadingTracks(false);
    }
  };

  const loadPublishedTasks = async (trackId?: string) => {
    setLoadingTasks(true);
    try {
      const body = await apiRequest<TaskListItem[]>('/api/tasks', {
        query: trackId ? { trackId } : {}
      });
      setTasks(body.data);
    } catch {
      setTasks([]);
    } finally {
      setLoadingTasks(false);
    }
  };

  useEffect(() => {
    void loadTracks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (createTrackId) void loadPublishedTasks(createTrackId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [createTrackId]);

  const createTask = async () => {
    if (!token) return;
    if (!createTrackId) {
      setError('Track is required');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiRequest<unknown>('/api/admin/tasks', {
        method: 'POST',
        token,
        body: {
          trackId: createTrackId,
          title: createTitle.trim(),
          slug: createSlug.trim(),
          description: createDescription.trim(),
          difficulty: createDifficulty,
          instructions: createInstructions.trim(),
          expectedOutput: createExpectedOutput.trim() ? createExpectedOutput.trim() : undefined,
          status: createStatus
        }
      });
      // Reset create form
      setCreateTitle('');
      setCreateSlug('');
      setCreateDescription('');
      setCreateInstructions('');
      setCreateExpectedOutput('');
      setCreateStatus('DRAFT');
      await loadPublishedTasks(createTrackId);
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.code ? `${maybeErr.code}: ${maybeErr.message}` : maybeErr.message);
    } finally {
      setSaving(false);
    }
  };

  const updateTask = async () => {
    if (!token || !updateTaskId) return;
    setSaving(true);
    setError(null);
    try {
      await apiRequest<unknown>(`/api/admin/tasks/${updateTaskId}`, {
        method: 'PATCH',
        token,
        body: {
          title: updateTitle.trim() ? updateTitle.trim() : undefined,
          slug: updateSlug.trim() ? updateSlug.trim() : undefined,
          description: updateDescription.trim() ? updateDescription.trim() : undefined,
          difficulty: updateDifficulty ? updateDifficulty : undefined,
          instructions: updateInstructions.trim() ? updateInstructions.trim() : undefined,
          expectedOutput: updateExpectedOutput.trim() ? updateExpectedOutput.trim() : undefined,
          status: updateStatus ? updateStatus : undefined
        }
      });
      setUpdateTitle('');
      setUpdateSlug('');
      setUpdateDescription('');
      setUpdateDifficulty('');
      setUpdateInstructions('');
      setUpdateExpectedOutput('');
      setUpdateStatus('');
      await loadPublishedTasks();
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(maybeErr.code ? `${maybeErr.code}: ${maybeErr.message}` : maybeErr.message);
    } finally {
      setSaving(false);
    }
  };

  const canCreate = Boolean(token) && Boolean(createTrackId) && createTitle.trim() && createSlug.trim() && createDescription.trim() && createInstructions.trim();

  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <div>
        <h1 className="text-2xl font-semibold">Tasks</h1>
        <p className="text-sm text-fg-muted mt-2">Create tasks and update status/content.</p>

        {error && <p className="mt-4 text-red-600">{error}</p>}

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="border rounded p-4 space-y-4">
            <div className="font-semibold">Create task</div>

            {loadingTracks && <p>Loading tracks...</p>}
            {tracksError && <p className="text-red-600">{tracksError}</p>}

            {!loadingTracks && (
              <div>
                <label className="block text-sm font-medium" htmlFor="createTaskTrackId">
                  trackId
                </label>
                <select
                  id="createTaskTrackId"
                  className="mt-1 w-full border rounded px-3 py-2"
                  value={createTrackId}
                  onChange={(e) => setCreateTrackId(e.target.value)}
                >
                  {tracks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium" htmlFor="createTaskTitle">
                title
              </label>
              <input
                id="createTaskTitle"
                className="mt-1 w-full border rounded px-3 py-2"
                value={createTitle}
                onChange={(e) => setCreateTitle(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="createTaskSlug">
                slug
              </label>
              <input
                id="createTaskSlug"
                className="mt-1 w-full border rounded px-3 py-2"
                value={createSlug}
                onChange={(e) => setCreateSlug(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="createTaskDescription">
                description
              </label>
              <textarea
                id="createTaskDescription"
                className="mt-1 w-full border rounded px-3 py-2 min-h-[90px]"
                value={createDescription}
                onChange={(e) => setCreateDescription(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="createTaskDifficulty">
                difficulty
              </label>
              <select
                id="createTaskDifficulty"
                className="mt-1 w-full border rounded px-3 py-2"
                value={createDifficulty}
                onChange={(e) => setCreateDifficulty(e.target.value as TaskListItem['difficulty'])}
              >
                <option value="BEGINNER">BEGINNER</option>
                <option value="INTERMEDIATE">INTERMEDIATE</option>
                <option value="ADVANCED">ADVANCED</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="createTaskInstructions">
                instructions
              </label>
              <textarea
                id="createTaskInstructions"
                className="mt-1 w-full border rounded px-3 py-2 min-h-[120px]"
                value={createInstructions}
                onChange={(e) => setCreateInstructions(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="createTaskExpectedOutput">
                expectedOutput (optional)
              </label>
              <textarea
                id="createTaskExpectedOutput"
                className="mt-1 w-full border rounded px-3 py-2 min-h-[90px]"
                value={createExpectedOutput}
                onChange={(e) => setCreateExpectedOutput(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="createTaskStatus">
                status
              </label>
              <select
                id="createTaskStatus"
                className="mt-1 w-full border rounded px-3 py-2"
                value={createStatus}
                onChange={(e) => setCreateStatus(e.target.value as TaskListItem['status'])}
              >
                <option value="DRAFT">DRAFT</option>
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>

            <button
              type="button"
              disabled={!canCreate || saving}
              onClick={() => void createTask()}
              className="rounded px-4 py-2 bg-brand text-brand-fg disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Create'}
            </button>
          </div>

          <div className="border rounded p-4 space-y-4">
            <div className="font-semibold">Update task</div>

            <div>
              <label className="block text-sm font-medium" htmlFor="updateTaskId">
                taskId
              </label>
              <input
                id="updateTaskId"
                className="mt-1 w-full border rounded px-3 py-2"
                value={updateTaskId}
                onChange={(e) => setUpdateTaskId(e.target.value)}
                placeholder="uuid"
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="updateTaskTitle">
                title (optional)
              </label>
              <input
                id="updateTaskTitle"
                className="mt-1 w-full border rounded px-3 py-2"
                value={updateTitle}
                onChange={(e) => setUpdateTitle(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="updateTaskSlug">
                slug (optional)
              </label>
              <input
                id="updateTaskSlug"
                className="mt-1 w-full border rounded px-3 py-2"
                value={updateSlug}
                onChange={(e) => setUpdateSlug(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="updateTaskDescription">
                description (optional)
              </label>
              <textarea
                id="updateTaskDescription"
                className="mt-1 w-full border rounded px-3 py-2 min-h-[90px]"
                value={updateDescription}
                onChange={(e) => setUpdateDescription(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="updateTaskDifficulty">
                difficulty (optional)
              </label>
              <select
                id="updateTaskDifficulty"
                className="mt-1 w-full border rounded px-3 py-2"
                value={updateDifficulty}
                onChange={(e) => setUpdateDifficulty(e.target.value as TaskListItem['difficulty'] | '')}
              >
                <option value="">Leave unchanged</option>
                <option value="BEGINNER">BEGINNER</option>
                <option value="INTERMEDIATE">INTERMEDIATE</option>
                <option value="ADVANCED">ADVANCED</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="updateTaskInstructions">
                instructions (optional)
              </label>
              <textarea
                id="updateTaskInstructions"
                className="mt-1 w-full border rounded px-3 py-2 min-h-[120px]"
                value={updateInstructions}
                onChange={(e) => setUpdateInstructions(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="updateTaskExpectedOutput">
                expectedOutput (optional)
              </label>
              <textarea
                id="updateTaskExpectedOutput"
                className="mt-1 w-full border rounded px-3 py-2 min-h-[90px]"
                value={updateExpectedOutput}
                onChange={(e) => setUpdateExpectedOutput(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="updateTaskStatus">
                status (optional)
              </label>
              <select
                id="updateTaskStatus"
                className="mt-1 w-full border rounded px-3 py-2"
                value={updateStatus}
                onChange={(e) => setUpdateStatus(e.target.value as TaskListItem['status'] | '')}
              >
                <option value="">Leave unchanged</option>
                <option value="DRAFT">DRAFT</option>
                <option value="PUBLISHED">PUBLISHED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>

            <button
              type="button"
              disabled={!token || !updateTaskId || saving}
              onClick={() => void updateTask()}
              className="rounded px-4 py-2 border border-border disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Update'}
            </button>
          </div>
        </div>

        <div className="mt-8 border rounded p-4">
          <div className="font-semibold">Published tasks (for reference)</div>
          {loadingTasks ? (
            <p className="mt-2">Loading...</p>
          ) : (
            <div className="mt-3 space-y-2">
              {tasks.length === 0 && <p className="text-sm text-fg-muted">No published tasks found.</p>}
              {tasks.map((t) => (
                <div key={t.id} className="flex items-start justify-between gap-4">
                  <div>
                    <div className="font-medium">{t.title}</div>
                    <div className="text-sm text-fg-muted">
                      {t.difficulty} • {t.status}
                    </div>
                  </div>
                  <div className="text-right">
                    <button
                      type="button"
                      className="rounded px-3 py-2 border border-border text-sm"
                      onClick={() => setUpdateTaskId(t.id)}
                    >
                      Use id
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="mt-3 text-xs text-fg-subtle">
            Note: listing uses the public `/api/tasks` endpoint, so it may include only published tasks.
          </div>
        </div>
      </div>
    </RoleGuard>
  );
}

