import type { UserRole } from '@prisma/client';
import { ApiError } from '../../errors/ApiError';
import { tasksRepository } from '../tasks/tasks.repository';
import { submissionsRepository } from './submissions.repository';
import type {
  SubmissionAssetDto,
  SubmissionDetailDto,
  SubmissionListItemDto,
  TaskSummaryDto
} from './submissions.types';
import type { CreateSubmissionBody } from './submissions.validation';

function toTaskSummary(task: { id: string; title: string; slug: string; difficulty: string; status: string }): TaskSummaryDto {
  return {
    id: task.id,
    title: task.title,
    slug: task.slug,
    difficulty: task.difficulty,
    status: task.status
  };
}

function toAssetDto(a: { id: string; kind: string; url: string; filename: string | null; mimeType: string | null; sizeBytes: number | null; createdAt: Date }): SubmissionAssetDto {
  return {
    id: a.id,
    kind: a.kind as SubmissionAssetDto['kind'],
    url: a.url,
    filename: a.filename,
    mimeType: a.mimeType,
    sizeBytes: a.sizeBytes,
    createdAt: a.createdAt
  };
}

function toDetailDto(row: NonNullable<Awaited<ReturnType<typeof submissionsRepository.findById>>>): SubmissionDetailDto {
  return {
    id: row.id,
    taskId: row.taskId,
    attemptNumber: row.attemptNumber,
    status: row.status,
    repoUrl: row.repoUrl,
    explanation: row.explanation,
    startedAt: row.startedAt,
    submittedAt: row.submittedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    task: toTaskSummary(row.task),
    assets: row.assets.map(toAssetDto)
  };
}

function toListItemDto(
  row: Awaited<ReturnType<typeof submissionsRepository.findManyByUserId>>[number]
): SubmissionListItemDto {
  return {
    id: row.id,
    taskId: row.taskId,
    attemptNumber: row.attemptNumber,
    status: row.status,
    repoUrl: row.repoUrl,
    startedAt: row.startedAt,
    submittedAt: row.submittedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export const submissionsService = {
  createSubmission: async (
    userId: string,
    role: UserRole,
    input: CreateSubmissionBody
  ): Promise<SubmissionDetailDto> => {
    if (role !== 'INDIVIDUAL' && role !== 'ADMIN') {
      throw new ApiError('Only INDIVIDUAL users can create submissions', 403, { code: 'FORBIDDEN' });
    }
    const task = await tasksRepository.findById(input.taskId, false);
    if (!task) throw new ApiError('Task not found', 404, { code: 'NOT_FOUND' });
    if (role !== 'ADMIN' && task.status !== 'PUBLISHED') {
      throw new ApiError('Submissions are only allowed for published tasks', 403, {
        code: 'TASK_NOT_PUBLISHED'
      });
    }
    const attemptNumber = await submissionsRepository.getNextAttemptNumber(input.taskId, userId);
    const repoUrl = input.repoUrl && input.repoUrl.trim() !== '' ? input.repoUrl.trim() : null;
    const startedAt = input.startedAt ?? new Date();
    const row = await submissionsRepository.create({
      taskId: input.taskId,
      userId,
      attemptNumber,
      repoUrl,
      explanation: input.explanation ?? null,
      startedAt,
      assets: input.assets?.length
        ? input.assets.map((a) => ({
            kind: a.kind as 'FILE' | 'LINK' | 'SCREENSHOT',
            url: a.url,
            filename: a.filename ?? undefined,
            mimeType: a.mimeType ?? undefined,
            sizeBytes: a.sizeBytes ?? undefined
          }))
        : undefined
    });
    return toDetailDto(row);
  },

  listMySubmissions: async (userId: string): Promise<SubmissionListItemDto[]> => {
    const rows = await submissionsRepository.findManyByUserId(userId);
    return rows.map(toListItemDto);
  },

  getMySubmissionById: async (
    userId: string,
    submissionId: string,
    role: UserRole
  ): Promise<SubmissionDetailDto> => {
    const row = await submissionsRepository.findById(submissionId);
    if (!row) throw new ApiError('Submission not found', 404, { code: 'NOT_FOUND' });
    if (role !== 'ADMIN' && row.userId !== userId) {
      throw new ApiError('Submission not found', 404, { code: 'NOT_FOUND' });
    }
    return toDetailDto(row);
  },

  submitSubmission: async (
    userId: string,
    submissionId: string,
    role: UserRole
  ): Promise<SubmissionDetailDto> => {
    const row = await submissionsRepository.findById(submissionId);
    if (!row) throw new ApiError('Submission not found', 404, { code: 'NOT_FOUND' });
    if (role !== 'ADMIN' && row.userId !== userId) {
      throw new ApiError('Submission not found', 404, { code: 'NOT_FOUND' });
    }
    if (row.status !== 'IN_PROGRESS') {
      throw new ApiError('Only in-progress submissions can be submitted', 400, {
        code: 'INVALID_STATUS'
      });
    }
    const updated = await submissionsRepository.updateStatusToSubmitted(
      submissionId,
      new Date()
    );
    return toDetailDto(updated);
  }
};
