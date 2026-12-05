import { randomUUID } from 'node:crypto';
import type { JobPostingStatus } from '@prisma/client';
import { Prisma } from '@prisma/client';
import { ApiError } from '../../errors/ApiError';
import { prisma } from '../../db/prisma';
import { objectStorage } from '../../storage/object-storage';
import { tracksRepository } from '../tracks/tracks.repository';
import { enqueueStage1Evaluation } from '../../queue/queue';
import {
  companyJobsRepository,
  QUALIFIED_SCORE_THRESHOLD,
  type JobPostingWithTrack
} from './company-jobs.repository';

const num = (v: bigint | number | null | undefined) =>
  v === null || v === undefined ? 0 : typeof v === 'bigint' ? Number(v) : v;

const scoreOf = (e: { finalScore: number | null; score: number | null }) =>
  e.finalScore ?? e.score ?? null;

const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/zip',
  'application/x-zip-compressed',
  'image/jpg',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp'
]);

const safeFileName = (name: string) => {
  const base = name
    .replace(/^.*[/\\]/, '')
    .replace(/[^\w.\- ()[\]]+/g, '_')
    .slice(0, 180);
  return base || 'file';
};

const assertAllowedFile = (mime: string, size: number, maxSizeBytes = 50 * 1024 * 1024) => {
  if (size <= 0 || size > maxSizeBytes) {
    const maxSizeMb = Math.floor(maxSizeBytes / (1024 * 1024));
    throw new ApiError(`File size must be between 1 byte and ${maxSizeMb}MB`, 400, {
      code: 'FILE_SIZE'
    });
  }
  if (!ALLOWED_MIME.has(mime)) {
    throw new ApiError('File type not allowed', 400, { code: 'FILE_TYPE' });
  }
};

const PRESIGNED_UPLOAD_TTL_SECONDS = 900;
const MAX_JOB_POSTING_ATTACHMENTS = 3;
const MAX_RESPONSE_FILES_PER_APPLICATION = 20;

const UUID_V4_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const normalizeContentType = (ct: string | undefined) =>
  (ct ?? '').split(';')[0]?.trim().toLowerCase() ?? '';

/** R2 may echo a canonical type (e.g. application/zip vs x-zip-compressed). */
const EQUIVALENT_MIME_PAIRS = new Set([
  ['application/zip', 'application/x-zip-compressed'].sort().join('\n'),
  ['image/jpeg', 'image/jpg'].sort().join('\n')
]);

const contentTypesCompatible = (stored: string | undefined, declared: string): boolean => {
  const a = normalizeContentType(stored);
  const b = normalizeContentType(declared);
  if (a === b) return true;
  if (!a) return true;
  if (!b) return false;
  const pair = [a, b].sort().join('\n');
  return EQUIVALENT_MIME_PAIRS.has(pair);
};

const assertJobAttachmentStorageKey = (jobId: string, storageKey: string) => {
  const prefix = `jobs/${jobId}/att/`;
  if (!storageKey.startsWith(prefix) || !UUID_V4_RE.test(storageKey.slice(prefix.length))) {
    throw new ApiError('Invalid storage key', 400, { code: 'INVALID_STORAGE_KEY' });
  }
};

const assertResponseFileStorageKey = (jobId: string, applicationId: string, storageKey: string) => {
  const prefix = `jobs/${jobId}/responses/${applicationId}/`;
  if (!storageKey.startsWith(prefix) || !UUID_V4_RE.test(storageKey.slice(prefix.length))) {
    throw new ApiError('Invalid storage key', 400, { code: 'INVALID_STORAGE_KEY' });
  }
};

async function deleteJobStorage(jobPostingId: string) {
  const att = await companyJobsRepository.listAttachmentKeysForJob(jobPostingId);
  const res = await companyJobsRepository.listResponseFileKeysForJob(jobPostingId);
  const keys = [...att.map((a) => a.storageKey), ...res.map((r) => r.storageKey)];
  await Promise.all(keys.map((k) => objectStorage.deleteObject(k)));
}

type JobRowWithCount = JobPostingWithTrack & {
  _count: { applications: number };
};

function buildJobPerformanceRow(
  job: JobRowWithCount,
  attempts: number,
  evals: Awaited<ReturnType<typeof companyJobsRepository.listCompletedEvaluationsInJobScope>>
) {
  const scores = evals
    .map((e) => scoreOf(e))
    .filter((s): s is number => s !== null && !Number.isNaN(s));
  const avgScore =
    scores.length > 0 ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null;
  const qualifiedUsers = new Set(
    evals
      .filter((e) => (scoreOf(e) ?? 0) >= QUALIFIED_SCORE_THRESHOLD)
      .map((e) => e.submission.userId)
  );
  return {
    id: job.id,
    title: job.title,
    status: job.status,
    track: job.track,
    location: job.location,
    employmentType: job.employmentType,
    applicants: job._count.applications,
    taskAttempts: attempts,
    averageScore: avgScore,
    qualifiedCount: qualifiedUsers.size,
    viewCount: job.viewCount,
    dueAt: job.dueAt.toISOString(),
    createdAt: job.createdAt.toISOString()
  };
}

function mergeActivity(
  jobs: Awaited<ReturnType<typeof companyJobsRepository.listRecentJobPostings>>,
  apps: Awaited<ReturnType<typeof companyJobsRepository.listRecentApplicationsDetailed>>,
  subs: Awaited<ReturnType<typeof companyJobsRepository.listRecentSubmissionsInScope>>,
  evals: Awaited<ReturnType<typeof companyJobsRepository.listRecentEvaluationsInScope>>
) {
  type Item = { kind: string; at: string; title: string; detail: string | null; refId: string };
  const items: Item[] = [];
  for (const jp of jobs) {
    items.push({
      kind: 'job_created',
      at: jp.createdAt.toISOString(),
      title: jp.title,
      detail: jp.track?.title ?? null,
      refId: jp.id
    });
  }
  for (const a of apps) {
    const name =
      a.candidate.individualProfile?.fullName ?? a.candidate.username ?? a.candidate.id;
    items.push({
      kind: 'application',
      at: a.createdAt.toISOString(),
      title: a.jobPosting.title,
      detail: name,
      refId: a.id
    });
  }
  for (const s of subs) {
    const name = s.user.individualProfile?.fullName ?? s.user.username ?? s.user.id;
    items.push({
      kind: 'task_attempt',
      at: s.createdAt.toISOString(),
      title: s.task.title,
      detail: name,
      refId: s.id
    });
  }
  for (const e of evals) {
    const u = e.submission.user;
    const name = u.individualProfile?.fullName ?? u.username ?? u.id;
    items.push({
      kind: 'evaluation_completed',
      at: e.updatedAt.toISOString(),
      title: e.submission.task.title,
      detail: name,
      refId: e.id
    });
  }
  items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  return items.slice(0, 15);
}

function buildTopCandidates(
  evals: Awaited<ReturnType<typeof companyJobsRepository.listEvaluationsForCompanyHiring>>
) {
  const best = new Map<
    string,
    {
      userId: string;
      name: string;
      bestScore: number;
      jobTitle: string;
      taskTitle: string;
      evaluatedAt: string;
    }
  >();
  for (const e of evals) {
    const sc = scoreOf(e);
    if (sc === null) continue;
    const uid = e.submission.userId;
    const u = e.submission.user;
    const name = u.individualProfile?.fullName ?? u.username ?? uid;
    const jobTitle =
      e.submission.task.track.jobPostings[0]?.title ?? e.submission.task.title;
    const prev = best.get(uid);
    if (!prev || sc > prev.bestScore) {
      best.set(uid, {
        userId: uid,
        name,
        bestScore: sc,
        jobTitle,
        taskTitle: e.submission.task.title,
        evaluatedAt: e.updatedAt.toISOString()
      });
    }
  }
  return [...best.values()]
    .sort((a, b) => b.bestScore - a.bestScore)
    .slice(0, 10)
    .map((r) => ({
      userId: r.userId,
      name: r.name,
      jobTitle: r.jobTitle,
      score: r.bestScore,
      completionStatus: 'Evaluated' as const,
      evaluatedAt: r.evaluatedAt,
      taskTitle: r.taskTitle
    }));
}

function chartSeries(
  attempts: Array<{ day: Date; count: bigint }>,
  applications: Array<{ day: Date; count: bigint }>,
  days: number
) {
  const map = new Map<string, { date: string; attempts: number; applications: number }>();
  const today = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    const key = d.toISOString().slice(0, 10);
    map.set(key, { date: key, attempts: 0, applications: 0 });
  }
  for (const row of attempts) {
    const key = new Date(row.day).toISOString().slice(0, 10);
    const cell = map.get(key);
    if (cell) cell.attempts = num(row.count);
  }
  for (const row of applications) {
    const key = new Date(row.day).toISOString().slice(0, 10);
    const cell = map.get(key);
    if (cell) cell.applications = num(row.count);
  }
  return [...map.values()];
}

export const companyJobsService = {
  async refreshJobStatuses() {
    await companyJobsRepository.expireStaleJobs();
  },

  createJob: async (
    companyUserId: string,
    input: {
      title: string;
      trackId?: string;
      location?: string | null;
      employmentType: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP';
      workArrangement?: 'REMOTE' | 'ONSITE' | 'HYBRID';
      jobField?: string | null;
      description: string;
      instructions: string;
      dueAt: string;
      assessmentQuestions?: Array<{
        order: number;
        questionText: string;
        maxMarks: number;
        scoringCriteria: string;
      }>;
    }
  ) => {
    const resolvedTrackId = input.trackId;
    if (resolvedTrackId) {
      const track = await tracksRepository.findById(resolvedTrackId);
      if (!track) throw new ApiError('Skill track not found', 404, { code: 'TRACK_NOT_FOUND' });
    }
    // If no trackId provided, leave it null — Model B jobs don't require a track.

    const dueAt = new Date(input.dueAt);
    if (Number.isNaN(dueAt.getTime())) {
      throw new ApiError('Invalid due date', 400, { code: 'INVALID_DUE' });
    }
    if (dueAt.getTime() <= Date.now()) {
      throw new ApiError('Due date must be in the future', 400, { code: 'DUE_IN_PAST' });
    }

    const job = await companyJobsRepository.createJobPosting({
      companyUserId,
      trackId: resolvedTrackId ?? null,
      title: input.title,
      location: input.location,
      employmentType: input.employmentType,
      workArrangement: input.workArrangement ?? 'ONSITE',
      jobField: input.jobField,
      description: input.description,
      instructions: input.instructions,
      dueAt
    });

    // Inline assessment questions
    if (input.assessmentQuestions?.length) {
      await prisma.$transaction(
        input.assessmentQuestions.map((q) =>
          prisma.jobAssessmentQuestion.create({
            data: {
              jobPostingId: job.id,
              order: q.order,
              questionText: q.questionText.trim(),
              maxMarks: q.maxMarks,
              scoringCriteria: q.scoringCriteria.trim()
            }
          })
        )
      );
    }

    return {
      job: {
        id: job.id,
        title: job.title,
        status: job.status,
        track: job.track,
        location: job.location,
        employmentType: job.employmentType,
        workArrangement: job.workArrangement,
        jobField: job.jobField,
        dueAt: job.dueAt.toISOString(),
        createdAt: job.createdAt.toISOString()
      }
    };
  },

  extendJobDeadline: async (companyUserId: string, jobId: string, newDueAt: string) => {
    const job = await companyJobsRepository.findJobForCompany(jobId, companyUserId);
    if (!job) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });

    const newDate = new Date(newDueAt);
    if (Number.isNaN(newDate.getTime())) {
      throw new ApiError('Invalid due date', 400, { code: 'INVALID_DUE' });
    }
    if (newDate <= job.dueAt) {
      throw new ApiError(
        'New deadline must be later than the current deadline — deadlines can only be extended, not shortened',
        400,
        { code: 'DEADLINE_NOT_EXTENDED' }
      );
    }

    const res = await companyJobsRepository.extendDeadline(jobId, companyUserId, newDate);
    if (res.count === 0) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    return { ok: true, dueAt: newDate.toISOString() };
  },

  addJobAttachments: async (companyUserId: string, jobId: string, files: Express.Multer.File[]) => {
    const row = await companyJobsRepository.findJobForCompany(jobId, companyUserId);
    if (!row) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    if (files.length > MAX_JOB_POSTING_ATTACHMENTS) {
      throw new ApiError('You can upload at most 3 files per job posting.', 400, {
        code: 'FILE_LIMIT'
      });
    }
    const created = [];
    for (const file of files) {
      assertAllowedFile(file.mimetype, file.size, 10 * 1024 * 1024);
      const key = `jobs/${jobId}/att/${randomUUID()}`;
      await objectStorage.putObject(key, file.buffer, file.mimetype);
      const name = safeFileName(file.originalname);
      const att = await companyJobsRepository.createJobPostingAttachment({
        jobPostingId: jobId,
        storageKey: key,
        fileName: name,
        mimeType: file.mimetype,
        fileSize: file.size
      });
      created.push({
        id: att.id,
        fileName: att.fileName,
        mimeType: att.mimeType,
        fileSize: att.fileSize
      });
    }
    return { attachments: created };
  },

  presignJobAttachmentUpload: async (
    companyUserId: string,
    jobId: string,
    input: { fileName: string; mimeType: string; sizeBytes: number }
  ) => {
    assertAllowedFile(input.mimeType, input.sizeBytes, 10 * 1024 * 1024);
    const row = await companyJobsRepository.findJobForCompany(jobId, companyUserId);
    if (!row) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    if (row.attachments.length >= MAX_JOB_POSTING_ATTACHMENTS) {
      throw new ApiError('You can upload at most 3 files per job posting.', 400, {
        code: 'FILE_LIMIT'
      });
    }

    if (objectStorage.mode() === 'local') {
      return {
        strategy: 'multipart' as const,
        postPath: `/api/company/jobs/${jobId}/attachments`
      };
    }

    const storageKey = `jobs/${jobId}/att/${randomUUID()}`;
    const uploadUrl = await objectStorage.presignedPutUrl(
      storageKey,
      input.mimeType,
      PRESIGNED_UPLOAD_TTL_SECONDS
    );
    return {
      strategy: 'presigned' as const,
      uploadUrl,
      storageKey,
      headers: { 'Content-Type': input.mimeType },
      expiresInSeconds: PRESIGNED_UPLOAD_TTL_SECONDS
    };
  },

  completeJobAttachmentUpload: async (
    companyUserId: string,
    jobId: string,
    input: { storageKey: string; fileName: string; mimeType: string; sizeBytes: number }
  ) => {
    if (objectStorage.mode() === 'local') {
      throw new ApiError('Complete step is only used after direct R2 upload', 400, {
        code: 'USE_MULTIPART_UPLOAD'
      });
    }
    assertJobAttachmentStorageKey(jobId, input.storageKey);
    assertAllowedFile(input.mimeType, input.sizeBytes, 10 * 1024 * 1024);

    const row = await companyJobsRepository.findJobForCompany(jobId, companyUserId);
    if (!row) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });

    const existingRow = await prisma.jobPostingAttachment.findFirst({
      where: { jobPostingId: jobId, storageKey: input.storageKey }
    });
    if (existingRow) {
      return {
        attachment: {
          id: existingRow.id,
          fileName: existingRow.fileName,
          mimeType: existingRow.mimeType,
          fileSize: existingRow.fileSize
        }
      };
    }

    const meta = await objectStorage.headObjectMeta(input.storageKey);
    if (!meta) {
      throw new ApiError('Upload not found in storage. Complete the PUT to R2 first.', 400, {
        code: 'OBJECT_NOT_FOUND'
      });
    }
    if (meta.contentLength !== input.sizeBytes) {
      throw new ApiError('Uploaded size does not match declared size', 400, {
        code: 'SIZE_MISMATCH'
      });
    }
    if (!contentTypesCompatible(meta.contentType, input.mimeType)) {
      throw new ApiError('Uploaded content type does not match declared type', 400, {
        code: 'TYPE_MISMATCH'
      });
    }

    const name = safeFileName(input.fileName);
    const created = await prisma.$transaction(async (tx) => {
      const count = await tx.jobPostingAttachment.count({ where: { jobPostingId: jobId } });
      if (count >= MAX_JOB_POSTING_ATTACHMENTS) {
        throw new ApiError('You can upload at most 3 files per job posting.', 400, {
          code: 'FILE_LIMIT'
        });
      }
      return tx.jobPostingAttachment.create({
        data: {
          jobPostingId: jobId,
          storageKey: input.storageKey,
          fileName: name,
          mimeType: input.mimeType,
          fileSize: input.sizeBytes
        }
      });
    });

    return {
      attachment: {
        id: created.id,
        fileName: created.fileName,
        mimeType: created.mimeType,
        fileSize: created.fileSize
      }
    };
  },

  listJobs: async (companyUserId: string) => {
    await companyJobsService.refreshJobStatuses();
    const jobs = await companyJobsRepository.listJobsForCompany(companyUserId);
    const rows = await Promise.all(
      jobs.map(async (job) => {
        const [attempts, evals] = await Promise.all([
          companyJobsRepository.countSubmissionsInJobScope(job),
          companyJobsRepository.listCompletedEvaluationsInJobScope(job)
        ]);
        return buildJobPerformanceRow(job as JobRowWithCount, attempts, evals);
      })
    );
    return { jobs: rows };
  },

  updateJobStatus: async (companyUserId: string, jobId: string, status: JobPostingStatus) => {
    await companyJobsService.refreshJobStatuses();
    const res = await companyJobsRepository.updateJobStatus(jobId, companyUserId, status);
    if (res.count === 0) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    return { ok: true, status };
  },

  deleteJobForCompany: async (companyUserId: string, jobId: string) => {
    const row = await companyJobsRepository.findJobForCompany(jobId, companyUserId);
    if (!row) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    await deleteJobStorage(jobId);
    await companyJobsRepository.deleteJobPosting(jobId);
    return { ok: true };
  },

  adminDeleteJob: async (jobId: string) => {
    const j = await prisma.jobPosting.findUnique({ where: { id: jobId } });
    if (!j) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    await deleteJobStorage(jobId);
    await companyJobsRepository.deleteJobPosting(jobId);
    return { ok: true };
  },

  adminListJobs: async () => {
    await companyJobsService.refreshJobStatuses();
    const rows = await companyJobsRepository.listAllJobsForAdmin();
    const now = new Date();
    return {
      jobs: rows.map((j) => ({
        id: j.id,
        title: j.title,
        status: j.status,
        dueAt: j.dueAt.toISOString(),
        createdAt: j.createdAt.toISOString(),
        applicantCount: j._count.applications,
        track: j.track,
        companyUserId: j.companyUser.id,
        organizationName: j.companyUser.companyProfile?.companyName ?? null,
        isPastDue: j.dueAt < now
      }))
    };
  },

  recordJobView: async (jobId: string) => {
    await companyJobsService.refreshJobStatuses();
    const job = await companyJobsRepository.findJobByIdPublic(jobId);
    if (!job) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    await companyJobsRepository.incrementViewCount(jobId);
    return { ok: true };
  },

  applyToJob: async (jobId: string, candidateUserId: string) => {
    await companyJobsService.refreshJobStatuses();
    const job = await companyJobsRepository.findJobByIdPublic(jobId);
    if (!job) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    if (job.status !== 'ACTIVE') {
      throw new ApiError('This job is not accepting applications', 400, { code: 'NOT_ACCEPTING' });
    }
    try {
      await companyJobsRepository.createApplication(jobId, candidateUserId);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        return { ok: true, alreadyApplied: true };
      }
      throw e;
    }
    return { ok: true, alreadyApplied: false };
  },

  listPublishedJobs: async (filters?: {
    trackId?: string;
    location?: string;
    employmentType?: 'FULL_TIME' | 'PART_TIME' | 'CONTRACT' | 'INTERNSHIP';
    workArrangement?: 'REMOTE' | 'ONSITE' | 'HYBRID';
    jobField?: string;
  }) => {
    await companyJobsService.refreshJobStatuses();
    const rows = await companyJobsRepository.listPublishedJobs(filters);
    const now = new Date();
    return {
      jobs: rows.map((j) => ({
        id: j.id,
        title: j.title,
        dueAt: j.dueAt.toISOString(),
        track: j.track,
        location: j.location,
        employmentType: j.employmentType,
        workArrangement: j.workArrangement,
        jobField: j.jobField,
        organizationName: j.companyUser.companyProfile?.companyName ?? 'Company',
        applicantCount: j._count.applications,
        isPastDue: j.dueAt < now
      }))
    };
  },

  getPublishedJobDetail: async (jobId: string, viewerUserId: string, viewerRole?: string) => {
    await companyJobsService.refreshJobStatuses();
    let payload: { job: Record<string, unknown> };
    const owned = await companyJobsRepository.findJobForCompany(jobId, viewerUserId);
    if (owned) {
      payload = companyJobsService.toPublicJobPayloadFromRow(owned, true);
    } else if (viewerRole === 'ADMIN') {
      const any = await prisma.jobPosting.findUnique({
        where: { id: jobId },
        include: {
          track: { select: { id: true, title: true, slug: true } },
          attachments: { orderBy: { createdAt: 'asc' } },
          companyUser: {
            select: { companyProfile: { select: { companyName: true } } }
          },
          _count: { select: { assessmentQuestions: true } }
        }
      });
      if (!any) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
      payload = companyJobsService.toPublicJobPayloadFromRow(any, false);
    } else {
      const row = await companyJobsRepository.findJobByIdPublic(jobId);
      if (!row) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
      payload = companyJobsService.toPublicJobPayloadFromRow(row, false);
    }
    let myResponse: ReturnType<typeof companyJobsService.serializeApplicationResponse> | null = null;
    if (viewerRole === 'INDIVIDUAL') {
      myResponse = await companyJobsService.loadMyResponse(jobId, viewerUserId);
    }
    return { ...payload, myResponse };
  },

  toPublicJobPayloadFromRow(
    row: {
      id: string;
      title: string;
      description: string;
      instructions: string;
      dueAt: Date;
      location: string | null;
      employmentType: string;
      workArrangement?: string;
      jobField?: string | null;
      status?: string;
      viewCount?: number;
      track: { id: string; title: string; slug: string } | null;
      attachments: Array<{
        id: string;
        fileName: string;
        mimeType: string;
        fileSize: number;
      }>;
      companyUser: { companyProfile: { companyName: string | null } | null };
      _count?: { assessmentQuestions: number };
    },
    isOwnerPreview: boolean
  ) {
    const now = new Date();
    const msLeft = row.dueAt.getTime() - now.getTime();
    return {
      job: {
        id: row.id,
        title: row.title,
        description: row.description,
        instructions: row.instructions,
        dueAt: row.dueAt.toISOString(),
        location: row.location,
        employmentType: row.employmentType,
        workArrangement: row.workArrangement ?? null,
        jobField: row.jobField ?? null,
        track: row.track ?? null,
        organizationName: isOwnerPreview
          ? row.companyUser.companyProfile?.companyName ?? 'Your organization'
          : row.companyUser.companyProfile?.companyName ?? 'Company',
        attachments: row.attachments.map((a) => ({
          id: a.id,
          fileName: a.fileName,
          mimeType: a.mimeType,
          fileSize: a.fileSize
        })),
        dueCountdown: { totalMs: Math.max(0, msLeft), isPastDue: msLeft <= 0 },
        hasAssessment: (row._count?.assessmentQuestions ?? 0) > 0,
        ...(row.status !== undefined ? { status: row.status } : {})
      }
    };
  },

  async loadMyResponse(jobId: string, candidateId: string) {
    const app = await companyJobsRepository.findApplication(jobId, candidateId);
    if (!app) return null;
    return companyJobsService.serializeApplicationResponse(app);
  },

  serializeApplicationResponse(app: {
    id: string;
    responseStatus: string;
    responseText: string | null;
    repoUrl?: string | null;
    responseSubmittedAt: Date | null;
    responseStartedAt: Date | null;
    responseFiles: Array<{ id: string; fileName: string; mimeType: string; fileSize: number }>;
  }) {
    return {
      id: app.id,
      status: app.responseStatus,
      text: app.responseText,
      repoUrl: app.repoUrl ?? null,
      submittedAt: app.responseSubmittedAt?.toISOString() ?? null,
      startedAt: app.responseStartedAt?.toISOString() ?? null,
      files: app.responseFiles.map((f) => ({
        id: f.id,
        fileName: f.fileName,
        mimeType: f.mimeType,
        fileSize: f.fileSize
      }))
    };
  },

  ensureJobResponseDraft: async (jobId: string, candidateUserId: string) => {
    await companyJobsService.refreshJobStatuses();
    const job = await companyJobsRepository.findJobByIdPublic(jobId);
    if (!job) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    if (job.dueAt < new Date()) {
      throw new ApiError('This job is past the submission deadline', 400, { code: 'PAST_DUE' });
    }
    await companyJobsService.applyToJob(jobId, candidateUserId);
    let app = await companyJobsRepository.findApplication(jobId, candidateUserId);
    if (!app) throw new ApiError('Could not start application', 500, { code: 'SERVER_ERROR' });
    if (app.responseStatus === 'SUBMITTED') {
      throw new ApiError('Already submitted', 400, { code: 'LOCKED' });
    }
    if (app.responseStatus === 'NOT_STARTED') {
      app = await companyJobsRepository.updateApplicationResponse(app.id, {
        responseStatus: 'DRAFT',
        responseStartedAt: new Date()
      });
    }
    return { response: companyJobsService.serializeApplicationResponse(app) };
  },

  patchJobResponse: async (
    jobId: string,
    candidateUserId: string,
    body: { text?: string | null; repoUrl?: string | null; submit?: boolean }
  ) => {
    await companyJobsService.refreshJobStatuses();
    const job = await companyJobsRepository.findJobByIdPublic(jobId);
    if (!job) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    if (job.dueAt < new Date()) {
      throw new ApiError('This job is past the submission deadline', 400, { code: 'PAST_DUE' });
    }
    const app = await companyJobsRepository.findApplication(jobId, candidateUserId);
    if (!app) throw new ApiError('Apply to this job first', 400, { code: 'NO_APPLICATION' });
    if (app.responseStatus === 'SUBMITTED') {
      throw new ApiError('Submitted response cannot be edited', 400, { code: 'LOCKED' });
    }
    if (app.responseStatus === 'NOT_STARTED') {
      throw new ApiError('Open the submission panel first', 400, { code: 'NOT_STARTED' });
    }
    const nextText = body.text !== undefined ? body.text : app.responseText;
    const nextRepoUrl = body.repoUrl !== undefined ? body.repoUrl : undefined;

    if (body.submit) {
      const updated = await companyJobsRepository.updateApplicationResponse(app.id, {
        responseText: nextText ?? null,
        ...(nextRepoUrl !== undefined && { repoUrl: nextRepoUrl }),
        responseStatus: 'SUBMITTED',
        responseSubmittedAt: new Date()
      });

      // Trigger Model B evaluation pipeline if this job has assessment questions
      const questionCount = await prisma.jobAssessmentQuestion.count({
        where: { jobPostingId: job.id }
      });
      if (questionCount > 0) {
        // Create evaluation record if it doesn't exist, then enqueue Stage 1
        await prisma.jobEvaluation.upsert({
          where: { jobApplicationId: app.id },
          create: { jobApplicationId: app.id },
          update: {} // no-op if already exists
        });
        await enqueueStage1Evaluation(app.id);
      }

      return { response: companyJobsService.serializeApplicationResponse(updated) };
    }
    const updated = await companyJobsRepository.updateApplicationResponse(app.id, {
      responseText: nextText ?? null,
      ...(nextRepoUrl !== undefined && { repoUrl: nextRepoUrl })
    });
    return { response: companyJobsService.serializeApplicationResponse(updated) };
  },

  addResponseFiles: async (jobId: string, candidateUserId: string, files: Express.Multer.File[]) => {
    await companyJobsService.refreshJobStatuses();
    const job = await companyJobsRepository.findJobByIdPublic(jobId);
    if (!job) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    if (job.dueAt < new Date()) {
      throw new ApiError('This job is past the submission deadline', 400, { code: 'PAST_DUE' });
    }
    const app = await companyJobsRepository.findApplication(jobId, candidateUserId);
    if (!app) throw new ApiError('Apply to this job first', 400, { code: 'NO_APPLICATION' });
    if (app.responseStatus === 'SUBMITTED') {
      throw new ApiError('Cannot add files after submit', 400, { code: 'LOCKED' });
    }
    if (app.responseStatus === 'NOT_STARTED') {
      throw new ApiError('Open the submission panel first', 400, { code: 'NOT_STARTED' });
    }
    const created = [];
    for (const file of files) {
      assertAllowedFile(file.mimetype, file.size);
      const key = `jobs/${jobId}/responses/${app.id}/${randomUUID()}`;
      await objectStorage.putObject(key, file.buffer, file.mimetype);
      const name = safeFileName(file.originalname);
      const row = await companyJobsRepository.createResponseFile({
        jobApplicationId: app.id,
        storageKey: key,
        fileName: name,
        mimeType: file.mimetype,
        fileSize: file.size
      });
      created.push({
        id: row.id,
        fileName: row.fileName,
        mimeType: row.mimeType,
        fileSize: row.fileSize
      });
    }
    const next = await companyJobsRepository.findApplication(jobId, candidateUserId);
    return {
      files: created,
      response: companyJobsService.serializeApplicationResponse(next!)
    };
  },

  presignResponseFileUpload: async (
    jobId: string,
    candidateUserId: string,
    input: { fileName: string; mimeType: string; sizeBytes: number }
  ) => {
    await companyJobsService.refreshJobStatuses();
    assertAllowedFile(input.mimeType, input.sizeBytes);
    const job = await companyJobsRepository.findJobByIdPublic(jobId);
    if (!job) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    if (job.dueAt < new Date()) {
      throw new ApiError('This job is past the submission deadline', 400, { code: 'PAST_DUE' });
    }
    const app = await companyJobsRepository.findApplication(jobId, candidateUserId);
    if (!app) throw new ApiError('Apply to this job first', 400, { code: 'NO_APPLICATION' });
    if (app.responseStatus === 'SUBMITTED') {
      throw new ApiError('Cannot add files after submit', 400, { code: 'LOCKED' });
    }
    if (app.responseStatus === 'NOT_STARTED') {
      throw new ApiError('Open the submission panel first', 400, { code: 'NOT_STARTED' });
    }
    if (app.responseFiles.length >= MAX_RESPONSE_FILES_PER_APPLICATION) {
      throw new ApiError('Too many files on this submission', 400, { code: 'FILE_LIMIT' });
    }

    if (objectStorage.mode() === 'local') {
      return {
        strategy: 'multipart' as const,
        postPath: `/api/job-postings/${jobId}/submissions/me/files`
      };
    }

    const storageKey = `jobs/${jobId}/responses/${app.id}/${randomUUID()}`;
    const uploadUrl = await objectStorage.presignedPutUrl(
      storageKey,
      input.mimeType,
      PRESIGNED_UPLOAD_TTL_SECONDS
    );
    return {
      strategy: 'presigned' as const,
      uploadUrl,
      storageKey,
      headers: { 'Content-Type': input.mimeType },
      expiresInSeconds: PRESIGNED_UPLOAD_TTL_SECONDS
    };
  },

  completeResponseFileUpload: async (
    jobId: string,
    candidateUserId: string,
    input: { storageKey: string; fileName: string; mimeType: string; sizeBytes: number }
  ) => {
    if (objectStorage.mode() === 'local') {
      throw new ApiError('Complete step is only used after direct R2 upload', 400, {
        code: 'USE_MULTIPART_UPLOAD'
      });
    }
    await companyJobsService.refreshJobStatuses();
    assertAllowedFile(input.mimeType, input.sizeBytes);
    const job = await companyJobsRepository.findJobByIdPublic(jobId);
    if (!job) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    if (job.dueAt < new Date()) {
      throw new ApiError('This job is past the submission deadline', 400, { code: 'PAST_DUE' });
    }
    const app = await companyJobsRepository.findApplication(jobId, candidateUserId);
    if (!app) throw new ApiError('Apply to this job first', 400, { code: 'NO_APPLICATION' });
    if (app.responseStatus === 'SUBMITTED') {
      throw new ApiError('Cannot add files after submit', 400, { code: 'LOCKED' });
    }
    if (app.responseStatus === 'NOT_STARTED') {
      throw new ApiError('Open the submission panel first', 400, { code: 'NOT_STARTED' });
    }

    assertResponseFileStorageKey(jobId, app.id, input.storageKey);

    const existingFile = await prisma.jobApplicationResponseFile.findFirst({
      where: { jobApplicationId: app.id, storageKey: input.storageKey }
    });
    if (existingFile) {
      const next = await companyJobsRepository.findApplication(jobId, candidateUserId);
      return {
        file: {
          id: existingFile.id,
          fileName: existingFile.fileName,
          mimeType: existingFile.mimeType,
          fileSize: existingFile.fileSize
        },
        response: companyJobsService.serializeApplicationResponse(next!)
      };
    }

    const meta = await objectStorage.headObjectMeta(input.storageKey);
    if (!meta) {
      throw new ApiError('Upload not found in storage. Complete the PUT to R2 first.', 400, {
        code: 'OBJECT_NOT_FOUND'
      });
    }
    if (meta.contentLength !== input.sizeBytes) {
      throw new ApiError('Uploaded size does not match declared size', 400, {
        code: 'SIZE_MISMATCH'
      });
    }
    if (!contentTypesCompatible(meta.contentType, input.mimeType)) {
      throw new ApiError('Uploaded content type does not match declared type', 400, {
        code: 'TYPE_MISMATCH'
      });
    }

    const name = safeFileName(input.fileName);
    await prisma.$transaction(async (tx) => {
      const count = await tx.jobApplicationResponseFile.count({
        where: { jobApplicationId: app.id }
      });
      if (count >= MAX_RESPONSE_FILES_PER_APPLICATION) {
        throw new ApiError('Too many files on this submission', 400, { code: 'FILE_LIMIT' });
      }
      await tx.jobApplicationResponseFile.create({
        data: {
          jobApplicationId: app.id,
          storageKey: input.storageKey,
          fileName: name,
          mimeType: input.mimeType,
          fileSize: input.sizeBytes
        }
      });
    });

    const next = await companyJobsRepository.findApplication(jobId, candidateUserId);
    const created = await prisma.jobApplicationResponseFile.findFirst({
      where: { jobApplicationId: app.id, storageKey: input.storageKey },
      orderBy: { createdAt: 'desc' }
    });
    if (!created) {
      throw new ApiError('Failed to record file', 500, { code: 'INTERNAL_ERROR' });
    }
    return {
      file: {
        id: created.id,
        fileName: created.fileName,
        mimeType: created.mimeType,
        fileSize: created.fileSize
      },
      response: companyJobsService.serializeApplicationResponse(next!)
    };
  },

  deleteResponseFile: async (jobId: string, candidateUserId: string, fileId: string) => {
    await companyJobsService.refreshJobStatuses();
    const job = await companyJobsRepository.findJobByIdPublic(jobId);
    if (!job) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    if (job.dueAt < new Date()) {
      throw new ApiError('This job is past the submission deadline', 400, { code: 'PAST_DUE' });
    }
    const app = await companyJobsRepository.findApplication(jobId, candidateUserId);
    if (!app) throw new ApiError('Not found', 404, { code: 'NOT_FOUND' });
    if (app.responseStatus === 'SUBMITTED') {
      throw new ApiError('Cannot remove files after submit', 400, { code: 'LOCKED' });
    }
    const file = await companyJobsRepository.findResponseFile(fileId, app.id);
    if (!file) throw new ApiError('Not found', 404, { code: 'NOT_FOUND' });
    await objectStorage.deleteObject(file.storageKey);
    await companyJobsRepository.deleteResponseFile(fileId, app.id);
    const next = await companyJobsRepository.findApplication(jobId, candidateUserId);
    return { ok: true, response: companyJobsService.serializeApplicationResponse(next!) };
  },

  getJobPostingAttachmentDownload: async (
    jobPostingId: string,
    attachmentId: string,
    viewerUserId: string,
    viewerRole?: string
  ) => {
    const job = await prisma.jobPosting.findUnique({
      where: { id: jobPostingId },
      select: { id: true, status: true, companyUserId: true }
    });
    if (!job) throw new ApiError('Not found', 404, { code: 'NOT_FOUND' });
    const att = await companyJobsRepository.findJobPostingAttachment(jobPostingId, attachmentId);
    if (!att) throw new ApiError('Not found', 404, { code: 'NOT_FOUND' });
    const owner = job.companyUserId === viewerUserId;
    const individualCanReadMaterials =
      viewerRole === 'INDIVIDUAL' && (job.status === 'ACTIVE' || job.status === 'EXPIRED');
    const canRead = owner || viewerRole === 'ADMIN' || individualCanReadMaterials;
    if (!canRead) throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    const url = await objectStorage.presignedGetUrl(att.storageKey, att.fileName);
    return {
      url,
      fileName: att.fileName,
      mimeType: att.mimeType,
      storageKey: att.storageKey
    };
  },

  getResponseFileDownload: async (fileId: string, viewerUserId: string, viewerRole?: string) => {
    const file = await companyJobsRepository.findResponseFileByIdWithJob(fileId);
    if (!file) throw new ApiError('Not found', 404, { code: 'NOT_FOUND' });
    const ownerCandidate = file.jobApplication.candidateUserId === viewerUserId;
    const ownerCompany = file.jobApplication.jobPosting.companyUserId === viewerUserId;
    if (!ownerCandidate && !ownerCompany && viewerRole !== 'ADMIN') {
      throw new ApiError('Forbidden', 403, { code: 'FORBIDDEN' });
    }
    const url = await objectStorage.presignedGetUrl(file.storageKey, file.fileName);
    return {
      url,
      fileName: file.fileName,
      mimeType: file.mimeType,
      storageKey: file.storageKey
    };
  },

  listJobResponsesForCompany: async (companyUserId: string, jobId: string) => {
    const row = await companyJobsRepository.findJobForCompany(jobId, companyUserId);
    if (!row) throw new ApiError('Job not found', 404, { code: 'NOT_FOUND' });
    const apps = await companyJobsRepository.listApplicationsForJobWithResponses(jobId);
    return {
      applications: apps.map((a) => ({
        id: a.id,
        shortlisted: a.shortlisted,
        responseStatus: a.responseStatus,
        responseSubmittedAt: a.responseSubmittedAt?.toISOString() ?? null,
        responseText: a.responseText,
        candidate: {
          id: a.candidate.id,
          displayName:
            a.candidate.individualProfile?.fullName ?? a.candidate.username ?? a.candidate.id
        },
        files: a.responseFiles.map((f) => ({
          id: f.id,
          fileName: f.fileName,
          mimeType: f.mimeType,
          fileSize: f.fileSize
        }))
      }))
    };
  },

  setShortlisted: async (
    companyUserId: string,
    applicationId: string,
    shortlisted: boolean
  ) => {
    const res = await companyJobsRepository.setApplicationShortlisted(
      applicationId,
      companyUserId,
      shortlisted
    );
    if (res.count === 0) throw new ApiError('Application not found', 404, { code: 'NOT_FOUND' });
    return { ok: true, shortlisted };
  },

  getDashboard: async (companyUserId: string) => {
    await companyJobsService.refreshJobStatuses();
    const jobs = await companyJobsRepository.listJobsForCompany(companyUserId);
    const totalJobs = jobs.length;
    const activeJobs = jobs.filter((j) => j.status === 'ACTIVE').length;

    const [
      viewsAgg,
      applicationsTotal,
      shortlistedTotal,
      subsRow,
      uniqueCandidatesRow,
      evalCompletedRow,
      qualifiedRow,
      avgRow,
      attemptsByDay,
      appsByDay,
      hiringEvals
    ] = await Promise.all([
      companyJobsRepository.sumJobViewsForCompany(companyUserId),
      companyJobsRepository.countApplicationsForCompany(companyUserId),
      companyJobsRepository.countShortlistedForCompany(companyUserId),
      companyJobsRepository.countDistinctSubmissionsInCompanyScope(companyUserId),
      companyJobsRepository.countUniqueCandidatesTouchingCompany(companyUserId),
      companyJobsRepository.countCompletedEvaluationsInCompanyScope(companyUserId),
      companyJobsRepository.countQualifiedCandidatesInCompanyScope(
        companyUserId,
        QUALIFIED_SCORE_THRESHOLD
      ),
      companyJobsRepository.averageEvaluationScoreInCompanyScope(companyUserId),
      companyJobsRepository.submissionsPerDayLastDays(companyUserId, 30),
      companyJobsRepository.applicationsPerDayLastDays(companyUserId, 30),
      companyJobsRepository.listEvaluationsForCompanyHiring(companyUserId, 400)
    ]);

    const jobsViewed = viewsAgg._sum.viewCount ?? 0;
    const taskAttempts = num(subsRow[0]?.count);
    const totalCandidates = num(uniqueCandidatesRow[0]?.count);
    const evaluationsCompleted = num(evalCompletedRow[0]?.count);
    const qualifiedCandidates = num(qualifiedRow[0]?.count);
    const avgScoreRaw = avgRow[0]?.avg;
    const averageCandidateScore =
      avgScoreRaw !== null && avgScoreRaw !== undefined
        ? Math.round(Number(avgScoreRaw) * 10) / 10
        : null;

    const funnel = {
      jobsViewed,
      applicationsSubmitted: applicationsTotal,
      taskAttempts,
      evaluationsCompleted,
      qualifiedCandidates,
      shortlistedCandidates: shortlistedTotal
    };

    const jobRows = await Promise.all(
      jobs.map(async (job) => {
        const [attempts, evals] = await Promise.all([
          companyJobsRepository.countSubmissionsInJobScope(job),
          companyJobsRepository.listCompletedEvaluationsInJobScope(job)
        ]);
        return buildJobPerformanceRow(job as JobRowWithCount, attempts, evals);
      })
    );

    const topBase = buildTopCandidates(hiringEvals);
    const topCandidates = await Promise.all(
      topBase.map(async (c) => {
        const app = await companyJobsRepository.findLatestApplicationForCandidate(
          companyUserId,
          c.userId
        );
        return { ...c, applicationId: app?.id ?? null };
      })
    );

    const [rj, ra, rs, re] = await Promise.all([
      companyJobsRepository.listRecentJobPostings(companyUserId, 6),
      companyJobsRepository.listRecentApplicationsDetailed(companyUserId, 6),
      companyJobsRepository.listRecentSubmissionsInScope(companyUserId, 6),
      companyJobsRepository.listRecentEvaluationsInScope(companyUserId, 6)
    ]);
    const recentActivity = mergeActivity(rj, ra, rs, re);

    const engagementChart = chartSeries(attemptsByDay, appsByDay, 30);

    const overallPassRate =
      evaluationsCompleted > 0
        ? Math.min(100, Math.round((qualifiedCandidates / evaluationsCompleted) * 100))
        : null;

    return {
      kpis: {
        totalJobsPosted: totalJobs,
        activeJobs,
        totalCandidates,
        taskAttempts,
        qualifiedCandidates,
        averageCandidateScore,
        applicationsSubmitted: applicationsTotal
      },
      funnel,
      engagementChart,
      overallPassRate,
      jobPerformance: jobRows,
      topCandidates,
      recentActivity,
      hasJobs: totalJobs > 0
    };
  }
};
