import type { EvaluationStatus, UserRole } from '@prisma/client';
import { prisma } from '../../db/prisma';

export const adminRepository = {
  listUsers: (input: { role?: UserRole; limit: number; offset: number }) => {
    return prisma.user.findMany({
      where: {
        ...(input.role ? { role: input.role } : {})
      },
      select: {
        id: true,
        clerkUserId: true,
        email: true,
        username: true,
        role: true,
        bannedAt: true,
        banReason: true,
        createdAt: true,
        updatedAt: true,
        individualProfile: { select: { fullName: true, headline: true } },
        companyProfile: { select: { companyName: true } }
      },
      orderBy: [{ createdAt: 'desc' }],
      take: input.limit,
      skip: input.offset
    });
  },

  getUserById: (userId: string) => {
    return prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        clerkUserId: true,
        email: true,
        username: true,
        role: true,
        bannedAt: true,
        banReason: true,
        createdAt: true,
        updatedAt: true,
        individualProfile: true,
        companyProfile: true,
        skillProfiles: {
          include: { track: { select: { id: true, title: true, slug: true } } },
          orderBy: [{ updatedAt: 'desc' }]
        }
      }
    });
  },

  listEvaluations: (input: { status?: EvaluationStatus; limit: number; offset: number }) => {
    return prisma.evaluation.findMany({
      where: {
        ...(input.status ? { status: input.status } : {})
      },
      select: {
        id: true,
        submissionId: true,
        evaluatorId: true,
        status: true,
        score: true,
        submissionScore: true,
        answersScore: true,
        feedbackSummary: true,
        createdAt: true,
        updatedAt: true,
        submission: {
          select: {
            userId: true,
            task: { select: { id: true, title: true, trackId: true } }
          }
        }
      },
      orderBy: [{ createdAt: 'desc' }],
      take: input.limit,
      skip: input.offset
    });
  },

  getEvaluationById: (evaluationId: string) => {
    return prisma.evaluation.findUnique({
      where: { id: evaluationId },
      include: {
        questions: {
          orderBy: { order: 'asc' },
          include: { answers: true }
        },
        submission: {
          include: {
            assets: { orderBy: { createdAt: 'asc' } },
            task: { select: { id: true, title: true, trackId: true } },
            user: {
              select: {
                id: true,
                clerkUserId: true,
                username: true,
                role: true,
                individualProfile: { select: { fullName: true, headline: true } }
              }
            }
          }
        }
      }
    });
  },

  suspendUser: (userId: string, reason: string | null) =>
    prisma.user.update({
      where: { id: userId },
      data: {
        bannedAt: new Date(),
        banReason: reason
      }
    }),

  unsuspendUser: (userId: string) =>
    prisma.user.update({
      where: { id: userId },
      data: {
        bannedAt: null,
        banReason: null
      }
    }),

  deleteUserById: (userId: string) =>
    prisma.user.delete({
      where: { id: userId }
    })
};

