import type { SubmissionAssetKind } from '@prisma/client';
import { prisma } from '../../db/prisma';

type CreateSubmissionInput = {
  taskId: string;
  userId: string;
  attemptNumber: number;
  repoUrl?: string | null;
  explanation?: string | null;
  startedAt?: Date | null;
  assets?: Array<{
    kind: SubmissionAssetKind;
    url: string;
    filename?: string | null;
    mimeType?: string | null;
    sizeBytes?: number | null;
  }>;
};

export const submissionsRepository = {
  getNextAttemptNumber: async (taskId: string, userId: string): Promise<number> => {
    const last = await prisma.submission.findFirst({
      where: { taskId, userId },
      orderBy: { attemptNumber: 'desc' },
      select: { attemptNumber: true }
    });
    return (last?.attemptNumber ?? 0) + 1;
  },

  create: async (input: CreateSubmissionInput) => {
    const { assets, ...data } = input;
    return prisma.submission.create({
      data: {
        taskId: data.taskId,
        userId: data.userId,
        attemptNumber: data.attemptNumber,
        repoUrl: data.repoUrl ?? undefined,
        explanation: data.explanation ?? undefined,
        startedAt: data.startedAt ?? undefined,
        ...(assets && assets.length > 0 && {
          assets: {
            create: assets.map((a) => ({
              kind: a.kind,
              url: a.url,
              filename: a.filename ?? undefined,
              mimeType: a.mimeType ?? undefined,
              sizeBytes: a.sizeBytes ?? undefined
            }))
          }
        })
      },
      include: {
        task: { select: { id: true, title: true, slug: true, difficulty: true, status: true } },
        assets: true
      }
    });
  },

  findById: (id: string) => {
    return prisma.submission.findUnique({
      where: { id },
      include: {
        task: { select: { id: true, title: true, slug: true, difficulty: true, status: true } },
        assets: { orderBy: { createdAt: 'asc' } }
      }
    });
  },

  findManyByUserId: (userId: string) => {
    return prisma.submission.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });
  },

  updateStatusToSubmitted: (id: string, submittedAt: Date) => {
    return prisma.submission.update({
      where: { id },
      data: { status: 'SUBMITTED', submittedAt },
      include: {
        task: { select: { id: true, title: true, slug: true, difficulty: true, status: true } },
        assets: { orderBy: { createdAt: 'asc' } }
      }
    });
  }
};
