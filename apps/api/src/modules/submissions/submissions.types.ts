import type { SubmissionStatus } from '@prisma/client';

export type SubmissionAssetDto = {
  id: string;
  kind: 'FILE' | 'LINK' | 'SCREENSHOT';
  url: string;
  filename: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  createdAt: Date;
};

export type TaskSummaryDto = {
  id: string;
  title: string;
  slug: string;
  difficulty: string;
  status: string;
};

export type SubmissionListItemDto = {
  id: string;
  taskId: string;
  attemptNumber: number;
  status: SubmissionStatus;
  repoUrl: string | null;
  startedAt: Date | null;
  submittedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type SubmissionDetailDto = SubmissionListItemDto & {
  explanation: string | null;
  task: TaskSummaryDto;
  assets: SubmissionAssetDto[];
};
