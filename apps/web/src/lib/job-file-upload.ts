import { ApiClientError, apiRequest, apiUpload } from '@/lib/api-client';

export type JobAttachmentMeta = {
  id: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
};

type MultipartStrategy = { strategy: 'multipart'; postPath: string };
type PresignedStrategy = {
  strategy: 'presigned';
  uploadUrl: string;
  storageKey: string;
  headers: Record<string, string>;
  expiresInSeconds: number;
};

type JobUploadPresignResult = MultipartStrategy | PresignedStrategy;

const fileMime = (f: File) => (f.type && f.type.trim()) || 'application/octet-stream';

/**
 * Company job posting attachments: R2 → presign + PUT + complete; local dev → multipart to Express (legacy).
 */
export async function uploadCompanyJobAttachmentsFlow(
  jobId: string,
  token: string,
  files: File[]
): Promise<JobAttachmentMeta[]> {
  if (files.length === 0) return [];

  const first = files[0]!;
  const probe = await apiRequest<JobUploadPresignResult>(`/api/company/jobs/${jobId}/attachments/presign`, {
    method: 'POST',
    token,
    body: { fileName: first.name, mimeType: fileMime(first), sizeBytes: first.size }
  });

  if (probe.data.strategy === 'multipart') {
    const fd = new FormData();
    for (const f of files) fd.append('files', f);
    const res = await apiUpload<{ attachments: JobAttachmentMeta[] }>(probe.data.postPath, fd, { token });
    return res.data.attachments;
  }

  const attachments: JobAttachmentMeta[] = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i]!;
    const pData =
      i === 0
        ? probe.data
        : (
            await apiRequest<PresignedStrategy>(`/api/company/jobs/${jobId}/attachments/presign`, {
              method: 'POST',
              token,
              body: { fileName: file.name, mimeType: fileMime(file), sizeBytes: file.size }
            })
          ).data;
    if (pData.strategy !== 'presigned') {
      throw new ApiClientError('Unexpected upload strategy from server', { code: 'UPLOAD_STRATEGY' });
    }
    const put = await fetch(pData.uploadUrl, {
      method: 'PUT',
      headers: pData.headers,
      body: file,
      mode: 'cors'
    });
    if (!put.ok) {
      throw new ApiClientError(`Direct upload failed (${put.status})`, {
        status: put.status,
        code: 'DIRECT_UPLOAD_FAILED'
      });
    }
    const done = await apiRequest<{ attachment: JobAttachmentMeta }>(
      `/api/company/jobs/${jobId}/attachments/complete`,
      {
        method: 'POST',
        token,
        body: {
          storageKey: pData.storageKey,
          fileName: file.name,
          mimeType: fileMime(file),
          sizeBytes: file.size
        }
      }
    );
    attachments.push(done.data.attachment);
  }
  return attachments;
}

export type JobResponseFileMeta = JobAttachmentMeta;

export type JobResponseUploadPayload = {
  files: JobResponseFileMeta[];
  response: {
    id: string;
    status: string;
    text: string | null;
    repoUrl: string | null;
    submittedAt: string | null;
    startedAt: string | null;
    files: JobResponseFileMeta[];
  };
};

/**
 * Candidate job response files: same strategy split as company attachments.
 */
export async function uploadJobResponseFilesFlow(
  jobId: string,
  token: string,
  files: File[]
): Promise<{ data: JobResponseUploadPayload }> {
  if (files.length === 0) {
    throw new ApiClientError('No files selected', { code: 'NO_FILES' });
  }

  const first = files[0]!;
  const probe = await apiRequest<JobUploadPresignResult>(
    `/api/job-postings/${jobId}/submissions/me/files/presign`,
    {
      method: 'POST',
      token,
      body: { fileName: first.name, mimeType: fileMime(first), sizeBytes: first.size }
    }
  );

  if (probe.data.strategy === 'multipart') {
    const fd = new FormData();
    for (const f of files) fd.append('files', f);
    return apiUpload<JobResponseUploadPayload>(probe.data.postPath, fd, { token });
  }

  const uploaded: JobResponseFileMeta[] = [];
  let lastResponse: JobResponseUploadPayload['response'] | undefined;

  for (let i = 0; i < files.length; i++) {
    const file = files[i]!;
    const pData =
      i === 0
        ? probe.data
        : (
            await apiRequest<PresignedStrategy>(`/api/job-postings/${jobId}/submissions/me/files/presign`, {
              method: 'POST',
              token,
              body: { fileName: file.name, mimeType: fileMime(file), sizeBytes: file.size }
            })
          ).data;
    if (pData.strategy !== 'presigned') {
      throw new ApiClientError('Unexpected upload strategy from server', { code: 'UPLOAD_STRATEGY' });
    }
    const put = await fetch(pData.uploadUrl, {
      method: 'PUT',
      headers: pData.headers,
      body: file,
      mode: 'cors'
    });
    if (!put.ok) {
      throw new ApiClientError(`Direct upload failed (${put.status})`, {
        status: put.status,
        code: 'DIRECT_UPLOAD_FAILED'
      });
    }
    const done = await apiRequest<{ file: JobResponseFileMeta; response: JobResponseUploadPayload['response'] }>(
      `/api/job-postings/${jobId}/submissions/me/files/complete`,
      {
        method: 'POST',
        token,
        body: {
          storageKey: pData.storageKey,
          fileName: file.name,
          mimeType: fileMime(file),
          sizeBytes: file.size
        }
      }
    );
    uploaded.push(done.data.file);
    lastResponse = done.data.response;
  }

  if (!lastResponse) {
    throw new ApiClientError('Upload did not return application state', { code: 'INTERNAL_ERROR' });
  }

  return {
    data: {
      files: uploaded,
      response: lastResponse
    }
  };
}
