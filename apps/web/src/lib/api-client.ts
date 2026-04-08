import type { ApiErrorResponse, ApiSuccessResponse } from '@veriloom/shared-types';

/**
 * Browser requests always use same-origin `/api/*` so Next.js rewrites proxy them
 * to the Express API (see `next.config.mjs`). This avoids all CORS issues.
 * `NEXT_PUBLIC_API_BASE_URL` is only honoured during SSR / server components.
 */
export const getApiBaseUrl = (): string => {
  if (typeof window !== 'undefined') return '';
  const raw = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (raw) return raw.replace(/\/$/, '');
  return (
    process.env.API_SERVER_SSR_URL?.replace(/\/$/, '') ??
    process.env.INTERNAL_API_URL?.replace(/\/$/, '') ??
    'http://127.0.0.1:4000'
  );
};

export class ApiClientError extends Error {
  status?: number;
  code?: string;

  constructor(message: string, opts?: { status?: number; code?: string }) {
    super(message);
    this.name = 'ApiClientError';
    this.status = opts?.status;
    this.code = opts?.code;
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  token?: string | null;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
};

const toQueryString = (query?: RequestOptions['query']) => {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    params.set(key, String(value));
  }
  const s = params.toString();
  return s ? `?${s}` : '';
};

export async function apiRequest<T>(
  path: string,
  opts: RequestOptions = {}
): Promise<ApiSuccessResponse<T>> {
  const url = `${getApiBaseUrl()}${path}${toQueryString(opts.query)}`;
  const controller = new AbortController();
  const timeoutMs = opts.timeoutMs ?? 12000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(opts.headers ?? {}),
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {})
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: controller.signal
    });
  } catch (err) {
    clearTimeout(timeoutId);
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError('Request timed out. Please try again.', { code: 'REQUEST_TIMEOUT' });
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  const json = (await res.json()) as ApiSuccessResponse<T> | ApiErrorResponse;

  if (!res.ok || !('success' in json) || json.success !== true) {
    const message = json && 'error' in json ? json.error.message : 'Request failed';
    const code = json && 'error' in json ? json.error.code : undefined;
    throw new ApiClientError(message, { status: res.status, code });
  }

  return json;
}

export async function apiUpload<T>(
  path: string,
  formData: FormData,
  opts: { token: string; method?: 'POST' | 'PATCH'; timeoutMs?: number }
): Promise<ApiSuccessResponse<T>> {
  const url = `${getApiBaseUrl()}${path}`;
  const controller = new AbortController();
  const timeoutMs = opts.timeoutMs ?? 120_000;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let res: Response;
  try {
    res = await fetch(url, {
      method: opts.method ?? 'POST',
      headers: {
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {})
      },
      body: formData,
      signal: controller.signal
    });
  } catch (err) {
    clearTimeout(timeoutId);
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiClientError('Upload timed out. Please try again.', { code: 'REQUEST_TIMEOUT' });
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }

  const json = (await res.json()) as ApiSuccessResponse<T> | ApiErrorResponse;

  if (!res.ok || !('success' in json) || json.success !== true) {
    const message = json && 'error' in json ? json.error.message : 'Upload failed';
    const code = json && 'error' in json ? json.error.code : undefined;
    throw new ApiClientError(message, { status: res.status, code });
  }

  return json;
}

export type SignedDownloadPayload = {
  downloadUrl: string;
  fileName: string;
  mimeType: string;
  requiresAuthFetch?: boolean;
};

/** Resolve a signed URL (or fetch+blob for local proxy) and trigger a browser download. */
export async function downloadViaSignedUrl(
  signedUrlPath: string,
  token: string,
  fallbackFileName: string
): Promise<void> {
  const meta = await apiRequest<SignedDownloadPayload>(signedUrlPath, { token, timeoutMs: 30_000 });
  const { downloadUrl, fileName, requiresAuthFetch } = meta.data;
  const name = fileName || fallbackFileName;

  if (!requiresAuthFetch) {
    window.open(downloadUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  const full = downloadUrl.startsWith('http') ? downloadUrl : `${getApiBaseUrl()}${downloadUrl}`;
  const res = await fetch(full, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    throw new ApiClientError('Download failed', { status: res.status });
  }
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objUrl);
}
