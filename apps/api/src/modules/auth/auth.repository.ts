import { prisma } from '../../db/prisma';
import type { UserRole } from '@prisma/client';

export const authRepository = {
  findById: (id: string) => {
    return prisma.user.findUnique({
      where: { id }
    });
  },
  findByIdWithProfileMarkers: (id: string) => {
    return prisma.user.findUnique({
      where: { id },
      include: {
        individualProfile: { select: { id: true } },
        companyProfile: { select: { id: true } }
      }
    });
  },
  findByClerkUserId: (clerkUserId: string) => {
    return prisma.user.findUnique({
      where: { clerkUserId },
      include: {
        individualProfile: { select: { id: true } },
        companyProfile: { select: { id: true } }
      }
    });
  },
  updateRole: (id: string, role: Exclude<UserRole, 'ADMIN'>) => {
    return prisma.user.update({
      where: { id },
      data: { role }
    });
  },
  completeProfile: async (input: {
    localUserId: string;
    role: 'INDIVIDUAL' | 'COMPANY';
    fullName: string;
    companyName?: string;
  }) => {
    return prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: input.localUserId },
        data: {
          role: input.role,
          username: input.fullName
        }
      });

      if (input.role === 'INDIVIDUAL') {
        await tx.companyProfile.deleteMany({ where: { userId: input.localUserId } });
        await tx.individualProfile.upsert({
          where: { userId: input.localUserId },
          update: {
            fullName: input.fullName
          },
          create: {
            userId: input.localUserId,
            fullName: input.fullName
          }
        });
      } else {
        await tx.individualProfile.deleteMany({ where: { userId: input.localUserId } });
        await tx.companyProfile.upsert({
          where: { userId: input.localUserId },
          update: {
            companyName: input.companyName!
          },
          create: {
            userId: input.localUserId,
            companyName: input.companyName!
          }
        });
      }

      return tx.user.findUnique({
        where: { id: input.localUserId },
        include: {
          individualProfile: { select: { id: true } },
          companyProfile: { select: { id: true } }
        }
      });
    });
  }
};
