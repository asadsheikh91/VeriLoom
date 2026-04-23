'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle,
  Loader2,
  RefreshCw,
  Shield,
  XCircle
} from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type PendingReview = {
  evaluationId: string;
  candidateName: string;
  candidateEmail: string;
  jobTitle: string;
  organizationName: string;
  stage2GeneratedAt: string;
  questions: Array<{
    id: string;
    order: number;
    questionText: string;
  }>;
};

type ListRes = { pendingReviews: PendingReview[] };

export default function AdminStage2ReviewsPage() {
  const { token } = useAuth();
  const [reviews, setReviews] = useState<PendingReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Record<string, string>>({});
  const [msgs, setMsgs] = useState<Record<string, { type: 'ok' | 'err'; text: string }>>({});

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<ListRes>('/api/admin/job-evaluations/pending-reviews', { token });
      setReviews(res.data.pendingReviews);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Failed to load reviews');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const approve = async (evaluationId: string) => {
    if (!token) return;
    setBusy((b) => ({ ...b, [evaluationId]: 'approve' }));
    setMsgs((m) => {
      const next = { ...m };
      delete next[evaluationId];
      return next;
    });
    try {
      await apiRequest(`/api/admin/job-evaluations/${evaluationId}/stage2/approve`, {
        method: 'POST',
        token
      });
      setMsgs((m) => ({ ...m, [evaluationId]: { type: 'ok', text: 'Approved — candidate window is now active.' } }));
      setReviews((prev) => prev.filter((r) => r.evaluationId !== evaluationId));
    } catch (e) {
      setMsgs((m) => ({
        ...m,
        [evaluationId]: {
          type: 'err',
          text: e instanceof ApiClientError ? e.message : 'Approve failed'
        }
      }));
    } finally {
      setBusy((b) => { const next = { ...b }; delete next[evaluationId]; return next; });
    }
  };

  const deny = async (evaluationId: string) => {
    if (!token) return;
    setBusy((b) => ({ ...b, [evaluationId]: 'deny' }));
    setMsgs((m) => { const next = { ...m }; delete next[evaluationId]; return next; });
    try {
      await apiRequest(`/api/admin/job-evaluations/${evaluationId}/stage2/deny`, {
        method: 'POST',
        token
      });
      setMsgs((m) => ({
        ...m,
        [evaluationId]: { type: 'ok', text: 'Denied — new questions will be generated.' }
      }));
      setReviews((prev) => prev.filter((r) => r.evaluationId !== evaluationId));
    } catch (e) {
      setMsgs((m) => ({
        ...m,
        [evaluationId]: {
          type: 'err',
          text: e instanceof ApiClientError ? e.message : 'Deny failed'
        }
      }));
    } finally {
      setBusy((b) => { const next = { ...b }; delete next[evaluationId]; return next; });
    }
  };

  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#1f2937]">Stage 2 question reviews</h1>
            <p className="mt-1 text-sm text-[#6b7280]">
              Review AI-generated Stage 2 question sets before they're sent to candidates. Approve to
              open the candidate's window, or deny to regenerate.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e5e7eb] bg-white px-4 py-2 text-sm font-semibold text-[#374151] shadow-sm hover:bg-[#f9fafb] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden />
            Refresh
          </button>
        </header>

        {loading && (
          <p className="flex items-center gap-2 text-[#6b7280]">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
            Loading…
          </p>
        )}
        {error && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        )}

        {!loading && reviews.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#e5e7eb] bg-white p-10 text-center">
            <Shield className="mx-auto h-10 w-10 text-[#9ca3af]" aria-hidden />
            <p className="mt-3 text-sm text-[#6b7280]">No question sets awaiting review.</p>
          </div>
        )}

        <ul className="space-y-4">
          {reviews.map((review) => (
            <li key={review.evaluationId}>
              <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm">
                {/* Header */}
                <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#65a30d]">
                      {review.organizationName} · {review.jobTitle}
                    </p>
                    <p className="mt-1 font-semibold text-[#1f2937]">{review.candidateName}</p>
                    <p className="text-sm text-[#6b7280]">{review.candidateEmail}</p>
                    <p className="mt-0.5 text-xs text-[#9ca3af]">
                      Generated {formatDateTime(review.stage2GeneratedAt)}
                    </p>
                  </div>
                </div>

                {/* Questions */}
                <div className="mt-5 space-y-3">
                  <p className="text-xs font-semibold uppercase text-[#6b7280]">
                    Generated questions
                  </p>
                  <ol className="space-y-3">
                    {review.questions.map((q) => (
                      <li
                        key={q.id}
                        className="flex gap-3 rounded-xl border border-[#f3f4f6] bg-[#f9fafb] p-4"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1f2937] text-xs font-bold text-white">
                          {q.order}
                        </span>
                        <p className="text-sm text-[#374151]">{q.questionText}</p>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Message */}
                {msgs[review.evaluationId] && (
                  <p
                    className={`mt-4 rounded-xl px-3 py-2 text-sm ${
                      msgs[review.evaluationId].type === 'ok'
                        ? 'bg-[#f7fee7] text-[#365314]'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {msgs[review.evaluationId].text}
                  </p>
                )}

                {/* Actions */}
                <div className="mt-5 flex gap-3">
                  <button
                    type="button"
                    disabled={Boolean(busy[review.evaluationId])}
                    onClick={() => void approve(review.evaluationId)}
                    className="flex items-center gap-2 rounded-xl bg-[#84cc16] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#65a30d] disabled:opacity-50"
                  >
                    {busy[review.evaluationId] === 'approve' ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    ) : (
                      <CheckCircle className="h-4 w-4" aria-hidden />
                    )}
                    Approve & open window
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busy[review.evaluationId])}
                    onClick={() => void deny(review.evaluationId)}
                    className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                  >
                    {busy[review.evaluationId] === 'deny' ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                    ) : (
                      <XCircle className="h-4 w-4" aria-hidden />
                    )}
                    Deny & regenerate
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </RoleGuard>
  );
}
