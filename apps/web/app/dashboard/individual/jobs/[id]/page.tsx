'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Download, Loader2, Upload } from 'lucide-react';
import { ApiClientError, apiRequest, downloadViaSignedUrl } from '@/lib/api-client';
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
  track: { id: string; title: string; slug: string };
  organizationName: string;
  attachments: Array<{ id: string; fileName: string; mimeType: string; fileSize: number }>;
  dueCountdown: { totalMs: number; isPastDue: boolean };
  status?: string;
};

type MyResponse = {
  id: string;
  status: string;
  text: string | null;
  submittedAt: string | null;
  startedAt: string | null;
  files: Array<{ id: string; fileName: string; mimeType: string; fileSize: number }>;
};

type DetailRes = { job: JobDetail; myResponse: MyResponse | null };

export default function IndividualJobDetailPage() {
  const params = useParams();
  const id = String(params.id ?? '');
  const { token } = useAuth();
  const [job, setJob] = useState<JobDetail | null>(null);
  const [myResponse, setMyResponse] = useState<MyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<DetailRes>(`/api/job-postings/${id}`, { token });
      setJob(res.data.job);
      setMyResponse(res.data.myResponse);
      setDraftText(res.data.myResponse?.text ?? '');
      void apiRequest(`/api/public/job-postings/${id}/view`, { method: 'POST' });
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Failed to load job');
      setJob(null);
      setMyResponse(null);
    } finally {
      setLoading(false);
    }
  }, [token, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const pastDeadline =
    Boolean(job?.dueCountdown.isPastDue) || job?.status === 'EXPIRED' || pastDeadlineFromDueAt(job?.dueAt);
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
      setMsg({ type: 'ok', text: 'You can now add files and submit before the deadline.' });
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
        body: { text: draftText || null }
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
        body: { text: draftText || null, submit: true }
      });
      setMyResponse(res.data.response);
      setMsg({ type: 'ok', text: 'Submitted. Thank you!' });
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
      setMsg({
        type: 'err',
        text: e instanceof ApiClientError ? e.message : 'Download failed'
      });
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
      setMsg({
        type: 'err',
        text: e instanceof ApiClientError ? e.message : 'Download failed'
      });
    } finally {
      setBusy(null);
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
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        )}

        {job && (
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="space-y-6 lg:col-span-3">
              <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#65a30d]">
                  {job.organizationName}
                </p>
                <h1 className="mt-2 text-2xl font-bold text-[#1f2937]">{job.title}</h1>
                <dl className="mt-4 flex flex-wrap gap-3 text-sm text-[#6b7280]">
                  <div>
                    <dt className="sr-only">Track</dt>
                    <dd>{job.track.title}</dd>
                  </div>
                  <span aria-hidden className="text-[#d1d5db]">
                    ·
                  </span>
                  <div>
                    <dt className="sr-only">Employment</dt>
                    <dd>{EMP_LABEL[job.employmentType] ?? job.employmentType}</dd>
                  </div>
                  {job.location ? (
                    <>
                      <span aria-hidden className="text-[#d1d5db]">
                        ·
                      </span>
                      <div>
                        <dt className="sr-only">Location</dt>
                        <dd>{job.location}</dd>
                      </div>
                    </>
                  ) : null}
                </dl>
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
                {job.attachments.length > 0 ? (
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
                ) : null}
              </div>
            </div>

            <div className="space-y-4 lg:col-span-2">
              <div
                className={`rounded-2xl border p-5 ${
                  pastDeadline
                    ? 'border-amber-200 bg-amber-50/80'
                    : 'border-[#d9f99d] bg-[#f7fee7]/70'
                }`}
              >
                <p className="text-xs font-semibold uppercase text-[#6b7280]">Due</p>
                <p className="mt-1 text-lg font-bold text-[#1f2937]">
                  {new Date(job.dueAt).toLocaleString()}
                </p>
                {pastDeadline ? (
                  <p className="mt-2 text-sm text-amber-900">
                    The deadline has passed. You can still read instructions and download materials, but
                    submissions are closed.
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-[#365314]">
                    Submit your response before this time. Late uploads are blocked automatically.
                  </p>
                )}
              </div>

              <div className="rounded-2xl border border-[#e5e7eb] bg-white p-5 shadow-sm">
                <h2 className="text-sm font-semibold text-[#1f2937]">Your submission</h2>

                {msg ? (
                  <p
                    role="status"
                    className={`mt-3 rounded-xl px-3 py-2 text-sm ${
                      msg.type === 'ok'
                        ? 'bg-[#f7fee7] text-[#365314]'
                        : 'bg-red-50 text-red-700'
                    }`}
                  >
                    {msg.text}
                  </p>
                ) : null}

                {submitted && myResponse ? (
                  <div className="mt-4 space-y-3 text-sm">
                    <p className="font-medium text-[#16a34a]">
                      Submitted {myResponse.submittedAt ? new Date(myResponse.submittedAt).toLocaleString() : ''}
                    </p>
                    {myResponse.text ? (
                      <div className="rounded-xl bg-[#f9fafb] p-3 whitespace-pre-wrap text-[#374151]">
                        {myResponse.text}
                      </div>
                    ) : null}
                    {myResponse.files.length ? (
                      <ul className="space-y-2">
                        {myResponse.files.map((f) => (
                          <li key={f.id} className="flex items-center justify-between gap-2">
                            <span className="text-[#374151]">{f.fileName}</span>
                            <button
                              type="button"
                              disabled={busy === `own-${f.id}`}
                              onClick={() => void dlOwn(f.id, f.fileName)}
                              className="text-xs font-semibold text-[#65a30d] hover:underline disabled:opacity-50"
                            >
                              Download
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ) : null}

                {!submitted && !pastDeadline ? (
                  <div className="mt-4 space-y-4">
                    {!myResponse || myResponse.status === 'NOT_STARTED' ? (
                      <button
                        type="button"
                        disabled={Boolean(busy)}
                        onClick={() => void startDraft()}
                        className="w-full rounded-xl bg-[#84cc16] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#65a30d] disabled:opacity-50"
                      >
                        {busy === 'start' ? 'Opening…' : 'Prepare submission'}
                      </button>
                    ) : null}

                    {canEdit ? (
                      <>
                        <div>
                          <label htmlFor="resp" className="mb-1 block text-xs font-medium text-[#6b7280]">
                            Written response (optional)
                          </label>
                          <textarea
                            id="resp"
                            rows={6}
                            value={draftText}
                            onChange={(e) => setDraftText(e.target.value)}
                            className="w-full resize-y rounded-xl border border-[#e5e7eb] bg-[#f8fafc] px-3 py-2 text-sm outline-none focus:border-[#84cc16]"
                            placeholder="Notes, links, or explanation to accompany your files…"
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
                          <p className="mt-1 text-xs text-[#9ca3af]">PDF, DOCX, images, ZIP — up to 50MB each</p>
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
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        )}
      </div>
    </RoleGuard>
  );
}

function pastDeadlineFromDueAt(dueAt: string | undefined): boolean {
  if (!dueAt) return false;
  const t = new Date(dueAt).getTime();
  return !Number.isNaN(t) && t <= Date.now();
}
