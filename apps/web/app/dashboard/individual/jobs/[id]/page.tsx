'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle,
  Clock,
  Download,
  Loader2,
  RefreshCw,
  Shield,
  Upload,
  XCircle
} from 'lucide-react';
import { ApiClientError, apiRequest, downloadViaSignedUrl } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { uploadJobResponseFilesFlow } from '@/lib/job-file-upload';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

const EMP_LABEL: Record<string, string> = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship'
};

type JobDetail = {
  id: string;
  title: string;
  description: string;
  instructions: string;
  dueAt: string;
  location: string | null;
  employmentType: string;
  workArrangement: string | null;
  jobField: string | null;
  track: { id: string; title: string; slug: string } | null;
  organizationName: string;
  attachments: Array<{ id: string; fileName: string; mimeType: string; fileSize: number }>;
  dueCountdown: { totalMs: number; isPastDue: boolean };
  status?: string;
  hasAssessment: boolean;
};

type MyResponse = {
  id: string;
  status: string;
  text: string | null;
  repoUrl: string | null;
  submittedAt: string | null;
  startedAt: string | null;
  files: Array<{ id: string; fileName: string; mimeType: string; fileSize: number }>;
};

type EvalRequest = { id: string; status: string; reason: string; createdAt: string };

type EvaluationStatus = {
  id: string;
  stage1Status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  stage2Status:
    | 'PENDING'
    | 'AWAITING_ADMIN'
    | 'ACTIVE'
    | 'IN_PROGRESS'
    | 'COMPLETED'
    | 'INCOMPLETE'
    | 'FAILED'
    | 'RESCHEDULED'
    | null;
  stage1Score: number | null;
  stage1MaxScore: number | null;
  stage2Score: number | null;
  finalScore: number | null;
  stage2WindowStart: string | null;
  stage2WindowEnd: string | null;
  rescheduleRequest: EvalRequest | null;
  reEvaluationRequest: EvalRequest | null;
};

type DetailRes = { job: JobDetail; myResponse: MyResponse | null };

export default function IndividualJobDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = String(params.id ?? '');
  const { token } = useAuth();

  const [job, setJob] = useState<JobDetail | null>(null);
  const [myResponse, setMyResponse] = useState<MyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Draft state
  const [draftText, setDraftText] = useState('');
  const [draftRepoUrl, setDraftRepoUrl] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Evaluation state
  const [evaluation, setEvaluation] = useState<EvaluationStatus | null>(null);
  const [evalLoading, setEvalLoading] = useState(false);

  // Request forms
  const [showReschedule, setShowReschedule] = useState(false);
  const [showReEval, setShowReEval] = useState(false);
  const [requestReason, setRequestReason] = useState('');
  const [requestBusy, setRequestBusy] = useState(false);
  const [requestMsg, setRequestMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadEvaluation = useCallback(
    async (applicationId: string) => {
      if (!token) return;
      setEvalLoading(true);
      try {
        const res = await apiRequest<{ evaluation: EvaluationStatus | null }>(
          `/api/job-applications/${applicationId}/evaluation`,
          { token }
        );
        setEvaluation(res.data.evaluation);
      } catch {
        // silent — evaluation may not exist yet
      } finally {
        setEvalLoading(false);
      }
    },
    [token]
  );

  const load = useCallback(async () => {
    if (!token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<DetailRes>(`/api/job-postings/${id}`, { token });
      setJob(res.data.job);
      setMyResponse(res.data.myResponse);
      setDraftText(res.data.myResponse?.text ?? '');
      setDraftRepoUrl(res.data.myResponse?.repoUrl ?? '');
      void apiRequest(`/api/public/job-postings/${id}/view`, { method: 'POST' });
      // if already submitted and job has assessment, load evaluation
      if (res.data.myResponse?.status === 'SUBMITTED' && res.data.job.hasAssessment) {
        void loadEvaluation(res.data.myResponse.id);
      }
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Failed to load job');
      setJob(null);
      setMyResponse(null);
    } finally {
      setLoading(false);
    }
  }, [token, id, loadEvaluation]);

  useEffect(() => {
    void load();
  }, [load]);

  const pastDeadline =
    Boolean(job?.dueCountdown.isPastDue) ||
    job?.status === 'EXPIRED' ||
    pastDeadlineFromDueAt(job?.dueAt);
  const submitted = myResponse?.status === 'SUBMITTED';
  const canEdit =
    !pastDeadline &&
    !submitted &&
    myResponse &&
    myResponse.status !== 'NOT_STARTED' &&
    myResponse.status !== undefined;

  const startDraft = async () => {
    if (!token || !id) return;
    setBusy('start');
    setMsg(null);
    try {
      const res = await apiRequest<{ response: MyResponse }>(
        `/api/job-postings/${id}/submissions/me`,
        { method: 'POST', token }
      );
      setMyResponse(res.data.response);
      setDraftText(res.data.response.text ?? '');
      setDraftRepoUrl(res.data.response.repoUrl ?? '');
      setMsg({ type: 'ok', text: 'Submission opened. Add files and submit before the deadline.' });
    } catch (e) {
      setMsg({
        type: 'err',
        text: e instanceof ApiClientError ? e.message : 'Could not open submission'
      });
    } finally {
      setBusy(null);
    }
  };

  const saveDraft = async () => {
    if (!token || !id) return;
    setBusy('save');
    setMsg(null);
    try {
      const res = await apiRequest<{ response: MyResponse }>(`/api/job-postings/${id}/submissions/me`, {
        method: 'PATCH',
        token,
        body: { text: draftText || null, repoUrl: draftRepoUrl.trim() || null }
      });
      setMyResponse(res.data.response);
      setMsg({ type: 'ok', text: 'Draft saved.' });
    } catch (e) {
      setMsg({
        type: 'err',
        text: e instanceof ApiClientError ? e.message : 'Save failed'
      });
    } finally {
      setBusy(null);
    }
  };

  const submitFinal = async () => {
    if (!token || !id) return;
    setBusy('submit');
    setMsg(null);
    try {
      const res = await apiRequest<{ response: MyResponse }>(`/api/job-postings/${id}/submissions/me`, {
        method: 'PATCH',
        token,
        body: { text: draftText || null, repoUrl: draftRepoUrl.trim() || null, submit: true }
      });
      setMyResponse(res.data.response);
      setMsg({ type: 'ok', text: 'Submitted — thank you!' });
      // trigger evaluation fetch if job has assessment
      if (job?.hasAssessment && res.data.response.id) {
        void loadEvaluation(res.data.response.id);
      }
    } catch (e) {
      setMsg({
        type: 'err',
        text: e instanceof ApiClientError ? e.message : 'Submit failed'
      });
    } finally {
      setBusy(null);
    }
  };

  const onUploadFiles = async (list: FileList | null) => {
    if (!token || !id || !list?.length) return;
    setBusy('upload');
    setMsg(null);
    try {
      const res = await uploadJobResponseFilesFlow(id, token, Array.from(list));
      setMyResponse(res.data.response);
      setMsg({ type: 'ok', text: 'Files uploaded.' });
    } catch (e) {
      setMsg({
        type: 'err',
        text: e instanceof ApiClientError ? e.message : 'Upload failed'
      });
    } finally {
      setBusy(null);
    }
  };

  const removeFile = async (fileId: string) => {
    if (!token || !id) return;
    setBusy(`del-${fileId}`);
    setMsg(null);
    try {
      await apiRequest(`/api/job-postings/${id}/submissions/me/files/${fileId}`, {
        method: 'DELETE',
        token
      });
      await load();
      setMsg({ type: 'ok', text: 'File removed.' });
    } catch (e) {
      setMsg({
        type: 'err',
        text: e instanceof ApiClientError ? e.message : 'Remove failed'
      });
    } finally {
      setBusy(null);
    }
  };

  const dlMaterial = async (attachmentId: string, name: string) => {
    if (!token) return;
    setBusy(`mat-${attachmentId}`);
    try {
      await downloadViaSignedUrl(
        `/api/job-postings/${id}/attachments/${attachmentId}/signed-url`,
        token,
        name
      );
    } catch (e) {
      setMsg({ type: 'err', text: e instanceof ApiClientError ? e.message : 'Download failed' });
    } finally {
      setBusy(null);
    }
  };

  const dlOwn = async (fileId: string, name: string) => {
    if (!token) return;
    setBusy(`own-${fileId}`);
    try {
      await downloadViaSignedUrl(`/api/job-response-files/${fileId}/signed-url`, token, name);
    } catch (e) {
      setMsg({ type: 'err', text: e instanceof ApiClientError ? e.message : 'Download failed' });
    } finally {
      setBusy(null);
    }
  };

  const submitReschedule = async () => {
    if (!token || !evaluation || !requestReason.trim()) return;
    setRequestBusy(true);
    setRequestMsg(null);
    try {
      await apiRequest(`/api/job-evaluations/${evaluation.id}/reschedule-request`, {
        method: 'POST',
        token,
        body: { reason: requestReason.trim() }
      });
      setRequestMsg({ type: 'ok', text: 'Reschedule request submitted. An admin will review it shortly.' });
      setShowReschedule(false);
      setRequestReason('');
      void loadEvaluation(myResponse!.id);
    } catch (e) {
      setRequestMsg({
        type: 'err',
        text: e instanceof ApiClientError ? e.message : 'Request failed'
      });
    } finally {
      setRequestBusy(false);
    }
  };

  const submitReEvaluation = async () => {
    if (!token || !evaluation || !requestReason.trim()) return;
    setRequestBusy(true);
    setRequestMsg(null);
    try {
      await apiRequest(`/api/job-evaluations/${evaluation.id}/re-evaluation-request`, {
        method: 'POST',
        token,
        body: { reason: requestReason.trim() }
      });
      setRequestMsg({
        type: 'ok',
        text: 'Re-evaluation request submitted. An admin will review it shortly.'
      });
      setShowReEval(false);
      setRequestReason('');
      void loadEvaluation(myResponse!.id);
    } catch (e) {
      setRequestMsg({
        type: 'err',
        text: e instanceof ApiClientError ? e.message : 'Request failed'
      });
    } finally {
      setRequestBusy(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['INDIVIDUAL']}>
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <Link
          href="/dashboard/individual/jobs"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#6b7280] hover:text-[#84cc16]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Job board
        </Link>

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

        {job && (
          <div className="grid gap-6 lg:grid-cols-5">
            {/* ── Left: job info ─────────────────────────────── */}
            <div className="space-y-6 lg:col-span-3">
              <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#65a30d]">
                  {job.organizationName}
                </p>
                <h1 className="mt-2 text-2xl font-bold text-[#1f2937]">{job.title}</h1>
                <dl className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#6b7280]">
                  {job.track && (
                    <>
                      <dd>{job.track.title}</dd>
                      <span aria-hidden className="text-[#d1d5db]">·</span>
                    </>
                  )}
                  <dd>{EMP_LABEL[job.employmentType] ?? job.employmentType}</dd>
                  {job.location && (
                    <>
                      <span aria-hidden className="text-[#d1d5db]">·</span>
                      <dd>{job.location}</dd>
                    </>
                  )}
                  {job.jobField && (
                    <>
                      <span aria-hidden className="text-[#d1d5db]">·</span>
                      <dd>{job.jobField}</dd>
                    </>
                  )}
                </dl>

                {job.hasAssessment && (
                  <div className="mt-4 flex items-center gap-2 rounded-xl border border-[#d9f99d] bg-[#f7fee7] px-3 py-2 text-xs font-medium text-[#365314]">
                    <Shield className="h-4 w-4 shrink-0" aria-hidden />
                    This role uses a two-stage AI evaluation. After you submit, your work is scored
                    automatically, then you may be invited for a live verification round.
                  </div>
                )}

                <div className="mt-6">
                  <h2 className="text-sm font-semibold text-[#1f2937]">Role description</h2>
                  <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-[#374151]">
                    {job.description}
                  </p>
                </div>
                <div className="mt-6">
                  <h2 className="text-sm font-semibold text-[#1f2937]">Instructions</h2>
                  <p className="mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-[#374151]">
                    {job.instructions}
                  </p>
                </div>
                {job.attachments.length > 0 && (
                  <div className="mt-6">
                    <h2 className="text-sm font-semibold text-[#1f2937]">Materials</h2>
                    <ul className="mt-2 space-y-2">
                      {job.attachments.map((a) => (
                        <li key={a.id} className="flex items-center justify-between gap-2 text-sm">
                          <span className="text-[#374151]">{a.fileName}</span>
                          <button
                            type="button"
                            disabled={busy === `mat-${a.id}`}
                            onClick={() => void dlMaterial(a.id, a.fileName)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#e5e7eb] px-3 py-1.5 text-xs font-semibold text-[#65a30d] hover:bg-[#f7fee7] disabled:opacity-50"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden />
                            Download
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {/* ── Right: submission + evaluation ─────────────── */}
            <div className="space-y-4 lg:col-span-2">
              {/* Deadline card */}
              <div
                className={`rounded-2xl border p-5 ${
                  pastDeadline ? 'border-amber-200 bg-amber-50/80' : 'border-[#d9f99d] bg-[#f7fee7]/70'
                }`}
              >
                <p className="text-xs font-semibold uppercase text-[#6b7280]">Due</p>
                <p className="mt-1 text-lg font-bold text-[#1f2937]">{formatDateTime(job.dueAt)}</p>
                {pastDeadline ? (
                  <p className="mt-2 text-sm text-amber-900">
                    Deadline passed. Submissions are closed.
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-[#365314]">
                    Submit your response before this time. Late uploads are blocked automatically.
                  </p>
                )}
              </div>

              {/* Submission card */}
              <div className="rounded-2xl border border-[#e5e7eb] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-semibold text-[#1f2937]">Your submission</h2>

                {msg && (
                  <p
                    role="status"
                    className={`mt-3 rounded-xl px-3 py-2 text-sm ${
                      msg.type === 'ok' ? 'bg-[#f7fee7] text-[#365314]' : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {msg.text}
                  </p>
                )}

                {/* Submitted view */}
                {submitted && myResponse ? (
                  <div className="mt-4 space-y-3 text-sm">
                    <p className="font-medium text-[#16a34a]">
                      Submitted {formatDateTime(myResponse.submittedAt)}
                    </p>
                    {myResponse.text && (
                      <div className="rounded-xl bg-[#f9fafb] p-3 whitespace-pre-wrap text-[#374151]">
                        {myResponse.text}
                      </div>
                    )}
                    {myResponse.repoUrl && (
                      <p className="text-xs text-[#6b7280]">
                        Repo:{' '}
                        <a
                          href={myResponse.repoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-[#65a30d] hover:underline"
                        >
                          {myResponse.repoUrl}
                        </a>
                      </p>
                    )}
                    {myResponse.files.length > 0 && (
                      <ul className="space-y-2">
                        {myResponse.files.map((f) => (
                          <li key={f.id} className="flex items-center justify-between gap-2">
                            <span className="truncate text-[#374151]">{f.fileName}</span>
                            <button
                              type="button"
                              disabled={busy === `own-${f.id}`}
                              onClick={() => void dlOwn(f.id, f.fileName)}
                              className="shrink-0 text-xs font-semibold text-[#65a30d] hover:underline disabled:opacity-50"
                            >
                              Download
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : null}

                {/* Draft / edit form */}
                {!submitted && !pastDeadline && (
                  <div className="mt-4 space-y-4">
                    {(!myResponse || myResponse.status === 'NOT_STARTED') && (
                      <button
                        type="button"
                        disabled={Boolean(busy)}
                        onClick={() => void startDraft()}
                        className="w-full rounded-xl bg-[#84cc16] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#65a30d] disabled:opacity-50"
                      >
                        {busy === 'start' ? 'Opening…' : 'Prepare submission'}
                      </button>
                    )}

                    {canEdit && (
                      <>
                        <div>
                          <label htmlFor="resp" className="mb-1 block text-xs font-medium text-[#6b7280]">
                            Written response (optional)
                          </label>
                          <textarea
                            id="resp"
                            rows={5}
                            value={draftText}
                            onChange={(e) => setDraftText(e.target.value)}
                            className="w-full resize-y rounded-xl border border-[#e5e7eb] bg-[#f8fafc] px-3 py-2 text-sm outline-none focus:border-[#84cc16]"
                            placeholder="Notes, explanation, context…"
                          />
                        </div>

                        <div>
                          <label htmlFor="repoUrl" className="mb-1 block text-xs font-medium text-[#6b7280]">
                            Repository / hosted link (optional)
                          </label>
                          <input
                            id="repoUrl"
                            type="url"
                            value={draftRepoUrl}
                            onChange={(e) => setDraftRepoUrl(e.target.value)}
                            placeholder="https://github.com/you/project"
                            className="w-full rounded-xl border border-[#e5e7eb] bg-[#f8fafc] px-3 py-2 text-sm outline-none focus:border-[#84cc16]"
                          />
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={Boolean(busy)}
                            onClick={() => void saveDraft()}
                            className="rounded-xl border border-[#e5e7eb] px-4 py-2 text-sm font-semibold text-[#374151] hover:bg-[#f9fafb] disabled:opacity-50"
                          >
                            {busy === 'save' ? 'Saving…' : 'Save draft'}
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busy)}
                            onClick={() => void submitFinal()}
                            className="rounded-xl bg-[#1f2937] px-4 py-2 text-sm font-semibold text-white hover:bg-black disabled:opacity-50"
                          >
                            {busy === 'submit' ? 'Submitting…' : 'Submit'}
                          </button>
                        </div>

                        <div>
                          <label className="mb-1 flex items-center gap-2 text-xs font-medium text-[#6b7280]">
                            <Upload className="h-4 w-4" aria-hidden />
                            Upload files
                          </label>
                          <input
                            type="file"
                            multiple
                            disabled={Boolean(busy)}
                            onChange={(e) => {
                              void onUploadFiles(e.target.files);
                              e.target.value = '';
                            }}
                            className="block w-full text-sm text-[#6b7280] file:mr-3 file:rounded-lg file:border-0 file:bg-[#ecfccb] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#365314]"
                          />
                          <p className="mt-1 text-xs text-[#9ca3af]">PDF, DOCX, images, ZIP — up to 10 MB each</p>
                        </div>

                        {myResponse?.files.length ? (
                          <ul className="space-y-2 text-sm">
                            {myResponse.files.map((f) => (
                              <li
                                key={f.id}
                                className="flex items-center justify-between gap-2 rounded-lg border border-[#f3f4f6] px-3 py-2"
                              >
                                <span className="truncate text-[#374151]">{f.fileName}</span>
                                <div className="flex shrink-0 gap-2">
                                  <button
                                    type="button"
                                    disabled={Boolean(busy)}
                                    onClick={() => void removeFile(f.id)}
                                    className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-50"
                                  >
                                    Remove
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy === `own-${f.id}`}
                                    onClick={() => void dlOwn(f.id, f.fileName)}
                                    className="text-xs font-semibold text-[#65a30d] hover:underline disabled:opacity-50"
                                  >
                                    Download
                                  </button>
                                </div>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* ── Evaluation status (only when submitted + hasAssessment) ── */}
              {submitted && job.hasAssessment && (
                <EvaluationPanel
                  evaluation={evaluation}
                  loading={evalLoading}
                  requestMsg={requestMsg}
                  showReschedule={showReschedule}
                  showReEval={showReEval}
                  requestReason={requestReason}
                  requestBusy={requestBusy}
                  onRefresh={() => myResponse && void loadEvaluation(myResponse.id)}
                  onAttemptStage2={() => {
                    if (evaluation)
                      router.push(`/dashboard/individual/stage2/consent?evaluationId=${evaluation.id}`);
                  }}
                  onOpenReschedule={() => {
                    setShowReEval(false);
                    setRequestReason('');
                    setRequestMsg(null);
                    setShowReschedule(true);
                  }}
                  onOpenReEval={() => {
                    setShowReschedule(false);
                    setRequestReason('');
                    setRequestMsg(null);
                    setShowReEval(true);
                  }}
                  onCancelRequest={() => {
                    setShowReschedule(false);
                    setShowReEval(false);
                    setRequestReason('');
                    setRequestMsg(null);
                  }}
                  onChangeReason={setRequestReason}
                  onSubmitReschedule={() => void submitReschedule()}
                  onSubmitReEval={() => void submitReEvaluation()}
                />
              )}
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Evaluation panel component
// ─────────────────────────────────────────────────────────────────────────────

type EvalPanelProps = {
  evaluation: EvaluationStatus | null;
  loading: boolean;
  requestMsg: { type: 'ok' | 'err'; text: string } | null;
  showReschedule: boolean;
  showReEval: boolean;
  requestReason: string;
  requestBusy: boolean;
  onRefresh: () => void;
  onAttemptStage2: () => void;
  onOpenReschedule: () => void;
  onOpenReEval: () => void;
  onCancelRequest: () => void;
  onChangeReason: (v: string) => void;
  onSubmitReschedule: () => void;
  onSubmitReEval: () => void;
};

function EvaluationPanel({
  evaluation,
  loading,
  requestMsg,
  showReschedule,
  showReEval,
  requestReason,
  requestBusy,
  onRefresh,
  onAttemptStage2,
  onOpenReschedule,
  onOpenReEval,
  onCancelRequest,
  onChangeReason,
  onSubmitReschedule,
  onSubmitReEval
}: EvalPanelProps) {
  return (
    <div className="rounded-2xl border border-[#e5e7eb] bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-[#1f2937]">Evaluation status</h2>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6b7280] hover:text-[#84cc16] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden />
          Refresh
        </button>
      </div>

      {loading && !evaluation && (
        <p className="mt-3 flex items-center gap-2 text-sm text-[#9ca3af]">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Checking evaluation…
        </p>
      )}

      {!loading && !evaluation && (
        <p className="mt-3 text-sm text-[#6b7280]">
          Your submission is being queued for evaluation. Check back in a moment.
        </p>
      )}

      {evaluation && (
        <div className="mt-4 space-y-4">
          {/* Stage 1 */}
          <StageRow
            label="Stage 1 — Submission review"
            status={evaluation.stage1Status}
            score={
              evaluation.stage1Score !== null && evaluation.stage1MaxScore
                ? `${Math.round((evaluation.stage1Score / evaluation.stage1MaxScore) * 50)}/50`
                : null
            }
          />

          {/* Stage 2 */}
          {evaluation.stage2Status && (
            <StageRow
              label="Stage 2 — Verification round"
              status={stage2DisplayStatus(evaluation.stage2Status)}
              score={
                evaluation.stage2Score !== null
                  ? `${Math.round((evaluation.stage2Score / 100) * 50)}/50`
                  : null
              }
            />
          )}

          {/* Final score */}
          {evaluation.finalScore !== null && (
            <div className="rounded-xl border border-[#d9f99d] bg-[#f7fee7] px-4 py-3">
              <p className="text-xs font-semibold uppercase text-[#6b7280]">Final score</p>
              <p className="mt-0.5 text-2xl font-bold text-[#1f2937]">
                {evaluation.finalScore.toFixed(1)}
                <span className="ml-1 text-sm font-normal text-[#6b7280]">/ 100</span>
              </p>
            </div>
          )}

          {/* Stage 2 window */}
          {evaluation.stage2WindowEnd &&
            (evaluation.stage2Status === 'ACTIVE' || evaluation.stage2Status === 'RESCHEDULED') && (
              <p className="flex items-center gap-1.5 text-xs text-[#6b7280]">
                <Clock className="h-3.5 w-3.5" aria-hidden />
                Window closes {formatDateTime(evaluation.stage2WindowEnd)}
              </p>
            )}

          {/* Attempt Stage 2 CTA */}
          {(evaluation.stage2Status === 'ACTIVE' || evaluation.stage2Status === 'RESCHEDULED') && (
            <button
              type="button"
              onClick={onAttemptStage2}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1f2937] py-3 text-sm font-semibold text-white shadow-sm hover:bg-black"
            >
              <Shield className="h-4 w-4" aria-hidden />
              Attempt Stage 2 — Verification Round
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          )}

          {/* Stage 2 in progress */}
          {evaluation.stage2Status === 'IN_PROGRESS' && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Your verification session is currently in progress. If you closed the window accidentally,
              please contact support immediately.
            </p>
          )}

          {/* Awaiting admin */}
          {evaluation.stage2Status === 'AWAITING_ADMIN' && (
            <p className="rounded-xl border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-800">
              Your Stage 2 questions are being reviewed by the platform admin. You'll be notified
              when your verification window opens.
            </p>
          )}

          {/* Stage 2 INCOMPLETE — reschedule */}
          {evaluation.stage2Status === 'INCOMPLETE' && !evaluation.rescheduleRequest && (
            <div>
              <p className="text-sm text-[#6b7280]">
                Your verification window expired before completion.
              </p>
              {!showReschedule ? (
                <button
                  type="button"
                  onClick={onOpenReschedule}
                  className="mt-2 text-sm font-semibold text-[#65a30d] hover:underline"
                >
                  Request a reschedule →
                </button>
              ) : (
                <RequestForm
                  label="Reason for reschedule request"
                  value={requestReason}
                  onChange={onChangeReason}
                  onSubmit={onSubmitReschedule}
                  onCancel={onCancelRequest}
                  busy={requestBusy}
                  msg={requestMsg}
                  submitLabel="Submit reschedule request"
                />
              )}
            </div>
          )}

          {/* Existing reschedule request */}
          {evaluation.rescheduleRequest && (
            <RequestStatusBadge
              label="Reschedule request"
              status={evaluation.rescheduleRequest.status}
              reason={evaluation.rescheduleRequest.reason}
            />
          )}

          {/* Stage 1 FAILED — re-evaluation */}
          {evaluation.stage1Status === 'FAILED' && !evaluation.reEvaluationRequest && (
            <div>
              <p className="text-sm text-red-700">Evaluation failed due to a technical error.</p>
              {!showReEval ? (
                <button
                  type="button"
                  onClick={onOpenReEval}
                  className="mt-2 text-sm font-semibold text-[#65a30d] hover:underline"
                >
                  Request re-evaluation →
                </button>
              ) : (
                <RequestForm
                  label="Reason / context for re-evaluation"
                  value={requestReason}
                  onChange={onChangeReason}
                  onSubmit={onSubmitReEval}
                  onCancel={onCancelRequest}
                  busy={requestBusy}
                  msg={requestMsg}
                  submitLabel="Submit re-evaluation request"
                />
              )}
            </div>
          )}

          {/* Existing re-evaluation request */}
          {evaluation.reEvaluationRequest && (
            <RequestStatusBadge
              label="Re-evaluation request"
              status={evaluation.reEvaluationRequest.status}
              reason={evaluation.reEvaluationRequest.reason}
            />
          )}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

type StageRowProps = {
  label: string;
  status: string;
  score: string | null;
};

function StageRow({ label, status, score }: StageRowProps) {
  const { icon, color, text } = stageStatusMeta(status);
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <span className={color}>{icon}</span>
        <span className="text-sm text-[#374151]">{label}</span>
      </div>
      <div className="text-right">
        <span className={`text-xs font-semibold ${color}`}>{text}</span>
        {score && <p className="text-xs text-[#9ca3af]">{score} pts</p>}
      </div>
    </div>
  );
}

function stageStatusMeta(status: string): { icon: React.ReactNode; color: string; text: string } {
  switch (status) {
    case 'COMPLETED':
      return {
        icon: <CheckCircle className="h-4 w-4" aria-hidden />,
        color: 'text-[#16a34a]',
        text: 'Completed'
      };
    case 'PROCESSING':
      return {
        icon: <Loader2 className="h-4 w-4 animate-spin" aria-hidden />,
        color: 'text-[#6b7280]',
        text: 'Processing'
      };
    case 'FAILED':
      return {
        icon: <XCircle className="h-4 w-4" aria-hidden />,
        color: 'text-red-600',
        text: 'Failed'
      };
    case 'ACTIVE':
    case 'RESCHEDULED':
      return {
        icon: <Shield className="h-4 w-4" aria-hidden />,
        color: 'text-[#65a30d]',
        text: status === 'RESCHEDULED' ? 'Rescheduled — ready' : 'Ready to attempt'
      };
    case 'IN_PROGRESS':
      return {
        icon: <Loader2 className="h-4 w-4 animate-spin" aria-hidden />,
        color: 'text-amber-600',
        text: 'In progress'
      };
    case 'INCOMPLETE':
      return {
        icon: <AlertTriangle className="h-4 w-4" aria-hidden />,
        color: 'text-amber-600',
        text: 'Incomplete'
      };
    case 'AWAITING_ADMIN':
      return {
        icon: <Clock className="h-4 w-4" aria-hidden />,
        color: 'text-blue-600',
        text: 'Awaiting review'
      };
    default:
      return {
        icon: <Clock className="h-4 w-4" aria-hidden />,
        color: 'text-[#9ca3af]',
        text: 'Pending'
      };
  }
}

function stage2DisplayStatus(status: string): string {
  // map raw enum to a display-friendly status string used by stageStatusMeta
  return status;
}

type RequestFormProps = {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
  busy: boolean;
  msg: { type: 'ok' | 'err'; text: string } | null;
  submitLabel: string;
};

function RequestForm({
  label,
  value,
  onChange,
  onSubmit,
  onCancel,
  busy,
  msg,
  submitLabel
}: RequestFormProps) {
  return (
    <div className="mt-3 space-y-3 rounded-xl border border-[#e5e7eb] p-4">
      {msg && (
        <p
          className={`rounded-lg px-3 py-2 text-xs ${
            msg.type === 'ok' ? 'bg-[#f7fee7] text-[#365314]' : 'bg-red-50 text-red-700'
          }`}
        >
          {msg.text}
        </p>
      )}
      <div>
        <label className="mb-1 block text-xs font-medium text-[#6b7280]">{label}</label>
        <textarea
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full resize-none rounded-xl border border-[#e5e7eb] bg-[#f8fafc] px-3 py-2 text-sm outline-none focus:border-[#84cc16]"
          placeholder="Explain why you need this…"
        />
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy || !value.trim()}
          onClick={onSubmit}
          className="rounded-xl bg-[#84cc16] px-4 py-2 text-xs font-semibold text-white hover:bg-[#65a30d] disabled:opacity-50"
        >
          {busy ? 'Submitting…' : submitLabel}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-[#e5e7eb] px-4 py-2 text-xs font-semibold text-[#374151] hover:bg-[#f9fafb]"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

type RequestStatusBadgeProps = {
  label: string;
  status: string;
  reason: string;
};

function RequestStatusBadge({ label, status, reason }: RequestStatusBadgeProps) {
  const isPending = status === 'PENDING';
  const isApproved = status === 'APPROVED';
  return (
    <div
      className={`rounded-xl border px-3 py-2 text-xs ${
        isPending
          ? 'border-amber-200 bg-amber-50 text-amber-800'
          : isApproved
            ? 'border-[#d9f99d] bg-[#f7fee7] text-[#365314]'
            : 'border-red-200 bg-red-50 text-red-700'
      }`}
    >
      <p className="font-semibold">
        {label}:{' '}
        <span className="font-normal">
          {isPending ? 'Pending admin review' : isApproved ? 'Approved' : 'Denied'}
        </span>
      </p>
      <p className="mt-1 text-[11px] opacity-75 line-clamp-2">{reason}</p>
    </div>
  );
}

function pastDeadlineFromDueAt(dueAt: string | undefined): boolean {
  if (!dueAt) return false;
  const t = new Date(dueAt).getTime();
  return !Number.isNaN(t) && t <= Date.now();
}
