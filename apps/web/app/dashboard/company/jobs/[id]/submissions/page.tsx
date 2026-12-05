'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Download, Shield } from 'lucide-react';
import { ApiClientError, apiRequest, downloadViaSignedUrl } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type AppRow = {
  id: string;
  shortlisted: boolean;
  responseStatus: string;
  responseSubmittedAt: string | null;
  responseText: string | null;
  candidate: { id: string; displayName: string };
  files: Array<{ id: string; fileName: string; mimeType: string; fileSize: number }>;
};

type ListRes = { applications: AppRow[] };

export default function JobSubmissionsPage() {
  const params = useParams();
  const id = String(params.id ?? '');
  const { token } = useAuth();
  const [rows, setRows] = useState<AppRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token || !id) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<ListRes>(`/api/company/jobs/${id}/submissions`, { token });
      setRows(res.data.applications);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Failed to load');
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [token, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const dl = async (fileId: string, name: string) => {
    if (!token) return;
    setDownloading(fileId);
    try {
      await downloadViaSignedUrl(`/api/job-response-files/${fileId}/signed-url`, token, name);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : 'Download failed');
    } finally {
      setDownloading(null);
    }
  };

  return (
    <RoleGuard allowedRoles={['COMPANY']}>
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <Link
          href="/dashboard/company"
          className="inline-flex items-center gap-2 text-sm font-semibold text-ink-3 hover:text-moss-2"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          Dashboard
        </Link>

        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-bold text-ink">Job submissions</h1>
          <Link
            href={`/dashboard/company/jobs/${id}/evaluations`}
            className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-ink-2 shadow-sm hover:border-line hover:text-moss"
          >
            <Shield className="h-4 w-4 text-moss-2" aria-hidden />
            Evaluations
          </Link>
        </div>

        {loading && <p className="text-ink-3">Loading…</p>}
        {error && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        )}

        {!loading && !rows.length ? (
          <p className="text-ink-3">No applications yet.</p>
        ) : null}

        <div className="space-y-6">
          {rows.map((a) => (
            <section
              key={a.id}
              className="rounded-2xl border border-line bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-ink">{a.candidate.displayName}</p>
                  <p className="text-sm text-ink-3">
                    Response: {a.responseStatus}
                    {a.responseSubmittedAt
                      ? ` · Submitted ${formatDateTime(a.responseSubmittedAt)}`
                      : ''}
                  </p>
                </div>
              </div>
              {a.responseText ? (
                <div className="mt-3 rounded-xl bg-paper-2 p-3 text-sm text-ink-2">
                  <p className="text-xs font-semibold uppercase text-ink-4">Written response</p>
                  <p className="mt-1 whitespace-pre-wrap">{a.responseText}</p>
                </div>
              ) : null}
              {a.files.length ? (
                <ul className="mt-3 space-y-2">
                  {a.files.map((f) => (
                    <li key={f.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="text-ink-2">{f.fileName}</span>
                      <button
                        type="button"
                        disabled={downloading === f.id}
                        onClick={() => void dl(f.id, f.fileName)}
                        className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-moss hover:bg-signal-wash disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden />
                        {downloading === f.id ? '…' : 'Download'}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-ink-4">No files attached</p>
              )}
            </section>
          ))}
        </div>
      </div>
    </RoleGuard>
  );
}
