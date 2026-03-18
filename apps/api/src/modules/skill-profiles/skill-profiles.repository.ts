import { prisma } from '../../db/prisma';

export const skillProfilesRepository = {
  findByUserAndTrack: (userId: string, trackId: string) => {
    return prisma.skillProfile.findUnique({
      where: { userId_trackId: { userId, trackId } },
      include: { track: { select: { id: true, title: true, slug: true } } }
    });
  },

  listByUserId: (userId: string) => {
    return prisma.skillProfile.findMany({
      where: { userId },
      include: { track: { select: { id: true, title: true, slug: true } } },
      orderBy: [{ updatedAt: 'desc' }]
    });
  },

  upsertByUserAndTrack: (input: {
    userId: string;
    trackId: string;
    verifiedLevel: 'UNVERIFIED' | 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
    averageScore: number | null;
    completedTaskCount: number;
    lastEvaluatedAt: Date | null;
  }) => {
    return prisma.skillProfile.upsert({
      where: { userId_trackId: { userId: input.userId, trackId: input.trackId } },
      create: {
        userId: input.userId,
        trackId: input.trackId,
        verifiedLevel: input.verifiedLevel,
        averageScore: input.averageScore ?? undefined,
        completedTaskCount: input.completedTaskCount,
        lastEvaluatedAt: input.lastEvaluatedAt ?? undefined
      },
      update: {
        verifiedLevel: input.verifiedLevel,
        averageScore: input.averageScore ?? null,
        completedTaskCount: input.completedTaskCount,
        lastEvaluatedAt: input.lastEvaluatedAt ?? null
      },
      include: { track: { select: { id: true, title: true, slug: true } } }
    });
  },

  listCompletedEvaluationsForUserTrack: (userId: string, trackId: string) => {
    return prisma.evaluation.findMany({
      where: {
        status: 'COMPLETED',
        score: { not: null },
        submission: {
          userId,
          task: { trackId }
        }
      },
      select: {
        updatedAt: true,
        score: true,
        submission: { select: { taskId: true } }
      },
      orderBy: [{ updatedAt: 'desc' }]
    });
  }
};

