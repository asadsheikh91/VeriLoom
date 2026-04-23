'use client';

import { useCallback, useEffect, useState } from 'react';
import { Calendar, CheckCircle, Loader2, RefreshCw, RotateCcw, XCircle } from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type RequestItem = {
  id: string;
  type: 'RESCHEDULE' | 'RE_EVALUATION';
  status: 'PENDING' | 'APPROVED' | 'DENIED';
  reason: string;
  createdAt: string;
  evaluation: {
    id: string;
    candidateName: string;
    candidateEmail: string;
    jobTitle: string;
    organizationName: string;
  };
};

type ListRes = { requests: RequestItem[] };

type ResolveModal = {
  requestId: string;
  type: 'RESCHEDULE' | 'RE_EVALUATION';
  action: 'APPROVED' | 'DENIED';
  adminNote: string;
};

export default function AdminRequestsDashboardPage() {
  const { token } = useAuth();
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'RESCHEDULE' | 'RE_EVALUATION'>('PENDING');

  const [modal, setModal] = useState<ResolveModal | null>(null);
  const [modalBusy, setModalBusy] = useState(false);
  const [modalMsg, setModalMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<ListRes>('/api/admin/job-evaluation-requests', { token });
      setRequests(res.data.requests);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Failed to load requests');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = requests.filter((r) => {
    if (filter === 'PENDING') return r.status === 'PENDING';
    if (filter === 'RESCHEDULE') return r.type === 'RESCHEDULE';
    if (filter === 'RE_EVALUATION') return r.type === 'RE_EVALUATION';
    return true;
  });

  const openModal = (req: RequestItem, action: 'APPROVED' | 'DENIED') => {
    setModal({ requestId: req.id, type: req.type, action, adminNote: '' });
    setModalMsg(null);
  };

  const resolveRequest = async () => {
    if (!modal || !token) return;
    setModalBusy(true);
    setModalMsg(null);
    const endpoint =
      modal.type === 'RESCHEDULE'
        ? `/api/admin/reschedule-requests/${modal.requestId}/resolve`
        : `/api/admin/re-evaluation-requests/${modal.requestId}/resolve`;
    try {
      await apiRequest(endpoint, {
        method: 'POST',
        token,
        body: { decision: modal.action, adminNote: modal.adminNote.trim() || undefined }
      });
      setModalMsg({
        type: 'ok',
        text: `Request ${modal.action === 'APPROVED' ? 'approved' : 'denied'} successfully.`
      });
      // update local state
      setRequests((prev) =>
        prev.map((r) =>
          r.id === modal.requestId ? { ...r, status: modal.action } : r
        )
      );
      setTimeout(() => setModal(null), 1200);
    } catch (e) {
      setModalMsg({
        type: 'err',
        text: e instanceof ApiClientError ? e.message : 'Failed to resolve request'
      });
    } finally {
      setModalBusy(false);
    }
  };

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;

  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <div className="mx-auto w-full max-w-4xl space-y-6">
        <header className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#1f2937]">Evaluation requests</h1>
            <p className="mt-1 text-sm text-[#6b7280]">
              Reschedule and re-evaluation requests submitted by candidates.
              {pendingCount > 0 && (
                <span className="ml-2 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">
                  {pendingCount} pending
                </span>
              )}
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

        {/* Filter tabs */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          {(
            [
              { key: 'PENDING', label: 'Pending' },
              { key: 'ALL', label: 'All' },
              { key: 'RESCHEDULE', label: 'Reschedule' },
              { key: 'RE_EVALUATION', label: 'Re-evaluation' }
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`shrink-0 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                filter === tab.key
                  ? 'bg-[#1f2937] text-white'
                  : 'border border-[#e5e7eb] bg-white text-[#374151] hover:bg-[#f9fafb]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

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

        {!loading && visible.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#e5e7eb] bg-white p-10 text-center">
            <RotateCcw className="mx-auto h-10 w-10 text-[#9ca3af]" aria-hidden />
            <p className="mt-3 text-sm text-[#6b7280]">No requests matching this filter.</p>
          </div>
        )}

        <ul className="space-y-3">
          {visible.map((req) => (
            <li key={req.id}>
              <div
                className={`rounded-2xl border p-5 shadow-sm ${
                  req.status === 'PENDING'
                    ? 'border-amber-200 bg-amber-50/60'
                    : req.status === 'APPROVED'
                      ? 'border-[#d9f99d] bg-[#f7fee7]/60'
                      : 'border-[#e5e7eb] bg-white'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${
                          req.type === 'RESCHEDULE'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-purple-100 text-purple-700'
                        }`}
                      >
                        {req.type === 'RESCHEDULE' ? (
                          <Calendar className="h-3 w-3" aria-hidden />
                        ) : (
                          <RotateCcw className="h-3 w-3" aria-hidden />
                        )}
                        {req.type === 'RESCHEDULE' ? 'Reschedule' : 'Re-evaluation'}
                      </span>
                      <StatusBadge status={req.status} />
                    </div>

                    <p className="font-semibold text-[#1f2937]">
                      {req.evaluation.candidateName}
                      <span className="ml-1.5 text-sm font-normal text-[#6b7280]">
                        {req.evaluation.candidateEmail}
                      </span>
                    </p>
                    <p className="text-sm text-[#6b7280]">
                      {req.evaluation.organizationName} · {req.evaluation.jobTitle}
                    </p>
                    <div className="mt-2 rounded-lg bg-white/80 px-3 py-2 text-sm text-[#374151]">
                      <span className="font-medium text-[#6b7280]">Reason: </span>
                      {req.reason}
                    </div>
                    <p className="text-xs text-[#9ca3af]">
                      Submitted {formatDateTime(req.createdAt)}
                    </p>
                  </div>

                  {req.status === 'PENDING' && (
                    <div className="flex shrink-0 gap-2 sm:flex-col">
                      <button
                        type="button"
                        onClick={() => openModal(req, 'APPROVED')}
                        className="flex items-center gap-1.5 rounded-xl bg-[#84cc16] px-4 py-2 text-xs font-semibold text-white hover:bg-[#65a30d]"
                      >
                        <CheckCircle className="h-3.5 w-3.5" aria-hidden />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => openModal(req, 'DENIED')}
                        className="flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden />
                        Deny
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Resolve modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-[#1f2937]">
              {modal.action === 'APPROVED' ? 'Approve request' : 'Deny request'}
            </h2>
            <p className="mt-1 text-sm text-[#6b7280]">
              {modal.action === 'APPROVED'
                ? modal.type === 'RESCHEDULE'
                  ? 'The candidate will receive a new Stage 2 window.'
                  : 'Stage 1 will be re-run for this candidate.'
                : 'The candidate will be notified that their request was denied.'}
            </p>

            <div className="mt-4">
              <label className="mb-1.5 block text-xs font-medium text-[#6b7280]">
                Admin note (optional)
              </label>
              <textarea
                rows={3}
                value={modal.adminNote}
                onChange={(e) => setModal((m) => m ? { ...m, adminNote: e.target.value } : null)}
                className="w-full resize-none rounded-xl border border-[#e5e7eb] bg-[#f8fafc] px-3 py-2 text-sm outline-none focus:border-[#84cc16]"
                placeholder="Add a note for the candidate (optional)…"
              />
            </div>

            {modalMsg && (
              <p
                className={`mt-3 rounded-xl px-3 py-2 text-sm ${
                  modalMsg.type === 'ok' ? 'bg-[#f7fee7] text-[#365314]' : 'bg-red-50 text-red-700'
                }`}
              >
                {modalMsg.text}
              </p>
            )}

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                disabled={modalBusy}
                onClick={() => void resolveRequest()}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white disabled:opacity-50 ${
                  modal.action === 'APPROVED'
                    ? 'bg-[#84cc16] hover:bg-[#65a30d]'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {modalBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : modal.action === 'APPROVED' ? (
                  <CheckCircle className="h-4 w-4" aria-hidden />
                ) : (
                  <XCircle className="h-4 w-4" aria-hidden />
                )}
                Confirm {modal.action === 'APPROVED' ? 'approval' : 'denial'}
              </button>
              <button
                type="button"
                onClick={() => setModal(null)}
                disabled={modalBusy}
                className="rounded-xl border border-[#e5e7eb] px-4 py-2.5 text-sm font-semibold text-[#374151] hover:bg-[#f9fafb] disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </RoleGuard>
  );
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'APPROVED')
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#dcfce7] px-2 py-0.5 text-xs font-semibold text-[#16a34a]">
        <CheckCircle className="h-3 w-3" aria-hidden />
        Approved
      </span>
    );
  if (status === 'DENIED')
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
        <XCircle className="h-3 w-3" aria-hidden />
        Denied
      </span>
    );
  return (
    <span className="inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">
      Pending
    </span>
  );
}
