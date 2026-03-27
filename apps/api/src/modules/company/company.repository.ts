import type { SkillVerificationLevel } from '@prisma/client';
import { prisma } from '../../db/prisma';

export const companyRepository = {
  listCandidateProfiles: (filters: {
    trackId?: string;
    verifiedLevel?: SkillVerificationLevel;
    minScore?: number;
  }) => {
    return prisma.skillProfile.findMany({
      where: {
        completedTaskCount: { gt: 0 },
        ...(filters.trackId ? { trackId: filters.trackId } : {}),
        ...(filters.verifiedLevel ? { verifiedLevel: filters.verifiedLevel } : {}),
        ...(filters.minScore !== undefined ? { averageScore: { gte: filters.minScore } } : {})
      },
      include: {
        track: { select: { id: true, title: true, slug: true } },
        user: {
          select: {
            id: true,
            clerkUserId: true,
            username: true,
            role: true,
            individualProfile: {
              select: {
                fullName: true,
                headline: true,
                githubUrl: true,
                portfolioUrl: true,
                linkedinUrl: true
              }
            }
          }
        }
      },
      orderBy: [{ updatedAt: 'desc' }]
    });
  },

  findCandidateUserWithProfiles: (userId: string) => {
    return prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        clerkUserId: true,
        username: true,
        role: true,
        individualProfile: {
          select: {
            fullName: true,
            headline: true,
            bio: true,
            githubUrl: true,
            portfolioUrl: true,
            linkedinUrl: true
          }
        },
        skillProfiles: {
          where: { completedTaskCount: { gt: 0 } },
          include: { track: { select: { id: true, title: true, slug: true } } },
          orderBy: [{ updatedAt: 'desc' }]
        }
      }
    });
  },

  listCompletedEvaluationsForCandidate: (userId: string) => {
    return prisma.evaluation.findMany({
      where: {
        status: 'COMPLETED',
        score: { not: null },
        submission: { userId }
      },
      select: {
        id: true,
        score: true,
        updatedAt: true,
        submission: {
          select: {
            id: true,
            task: {
              select: {
                id: true,
                title: true,
                difficulty: true,
                track: { select: { id: true, title: true, slug: true } }
              }
            }
          }
        }
      },
      orderBy: [{ updatedAt: 'desc' }]
    });
  },

  listSkillProfilesForUsersTrack: (userIds: string[], trackId: string) => {
    return prisma.skillProfile.findMany({
      where: {
        userId: { in: userIds },
        trackId,
        completedTaskCount: { gt: 0 }
      },
      include: { track: { select: { id: true, title: true, slug: true } } }
    });
  },

  listCompletedEvaluationsForUsersTrack: (userIds: string[], trackId: string) => {
    return prisma.evaluation.findMany({
      where: {
        status: 'COMPLETED',
        score: { not: null },
        submission: {
          userId: { in: userIds },
          task: { trackId }
        }
      },
      select: {
        updatedAt: true,
        score: true,
        submission: {
          select: {
            userId: true,
            taskId: true
          }
        }
      },
      orderBy: [{ updatedAt: 'desc' }]
    });
  }
};

