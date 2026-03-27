'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type TaskDetail = {
  id: string;
  title: string;
  slug: string;
  description: string;
  difficulty: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  instructions: string;
  expectedOutput: string | null;
  trackId: string;
};

export default function IndividualTaskDetailPage({ params }: { params: { taskId: string } }) {
  const router = useRouter();
  const { token } = useAuth();
  const { taskId } = params;

  const [task, setTask] = useState<TaskDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [repoUrl, setRepoUrl] = useState('');
  const [explanation, setExplanation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    void apiRequest<TaskDetail>(`/api/tasks/${taskId}`)
      .then((body) => setTask(body.data))
      .catch((err) => {
        const e = err as Error;
        setError(e.message || 'Failed to load task');
      })
      .finally(() => setLoading(false));
  }, [taskId]);

  const createSubmission = async () => {
    if (!token) return;
    if (!repoUrl.trim()) {
      setSubmitError('Repository URL is required');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    try {
      const body = await apiRequest<{ id: string }>(`/api/submissions`, {
        method: 'POST',
        token,
        body: {
          taskId,
          repoUrl,
          explanation: explanation ? explanation : undefined
        }
      });

      const submissionId = body.data.id;
      router.replace(`/dashboard/individual/submissions/${submissionId}`);
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setSubmitError(maybeErr.code ? `${maybeErr.code}: ${maybeErr.message}` : maybeErr.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['INDIVIDUAL']}>
      <div>
        {loading && <p>Loading...</p>}
        {error && <p className="text-red-600">{error}</p>}

        {task && (
          <>
            <h1 className="text-2xl font-semibold">{task.title}</h1>
            <div className="text-sm text-fg-muted mt-1">
              {task.difficulty} • {task.status}
            </div>
            <p className="mt-3 text-sm text-fg">{task.description}</p>

            <section className="mt-6">
              <h2 className="font-semibold">Instructions</h2>
              <pre className="mt-2 whitespace-pre-wrap border rounded p-3 text-sm bg-soft-bg dark:bg-logo-bg/40">
                {task.instructions}
              </pre>
              {task.expectedOutput && (
                <>
                  <h3 className="font-semibold mt-4">Expected output</h3>
                  <pre className="mt-2 whitespace-pre-wrap border rounded p-3 text-sm bg-soft-bg dark:bg-logo-bg/40">
                    {task.expectedOutput}
                  </pre>
                </>
              )}
            </section>

            <section className="mt-6 border rounded p-4">
              <h2 className="font-semibold">Start a submission</h2>
              <p className="text-sm text-fg-muted mt-1">
                Submit your repository URL and a short explanation. You can later finalize when you&apos;re ready.
              </p>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="block text-sm font-medium" htmlFor="repoUrl">
                    Repository URL
                  </label>
                  <input
                    id="repoUrl"
                    className="mt-1 w-full border rounded px-3 py-2"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/user/repo"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium" htmlFor="explanation">
                    Explanation (optional)
                  </label>
                  <textarea
                    id="explanation"
                    className="mt-1 w-full border rounded px-3 py-2 min-h-[120px]"
                    value={explanation}
                    onChange={(e) => setExplanation(e.target.value)}
                    placeholder="Briefly describe what you built and how to run it."
                  />
                </div>

                {submitError && <p className="text-sm text-red-600">{submitError}</p>}

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void createSubmission()}
                  className="rounded px-4 py-2 bg-brand text-brand-fg disabled:opacity-60"
                >
                  {submitting ? 'Starting...' : 'Start submission'}
                </button>
              </div>
            </section>
          </>
        )}
      </div>
    </RoleGuard>
  );
}

