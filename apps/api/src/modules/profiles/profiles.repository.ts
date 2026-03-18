import { prisma } from '../../db/prisma';

type CreateIndividualInput = {
  userId: string;
  fullName: string;
  headline?: string | null;
  bio?: string | null;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  linkedinUrl?: string | null;
};

type UpdateIndividualInput = {
  fullName?: string;
  headline?: string | null;
  bio?: string | null;
  githubUrl?: string | null;
  portfolioUrl?: string | null;
  linkedinUrl?: string | null;
};

type CreateCompanyInput = {
  userId: string;
  companyName: string;
  website?: string | null;
  industry?: string | null;
  description?: string | null;
};

type UpdateCompanyInput = {
  companyName?: string;
  website?: string | null;
  industry?: string | null;
  description?: string | null;
};

export const profilesRepository = {
  findIndividualByUserId: (userId: string) => {
    return prisma.individualProfile.findUnique({
      where: { userId }
    });
  },

  findCompanyByUserId: (userId: string) => {
    return prisma.companyProfile.findUnique({
      where: { userId }
    });
  },

  createIndividualProfile: (input: CreateIndividualInput) => {
    return prisma.individualProfile.create({
      data: {
        userId: input.userId,
        fullName: input.fullName,
        headline: input.headline ?? undefined,
        bio: input.bio ?? undefined,
        githubUrl: input.githubUrl ?? undefined,
        portfolioUrl: input.portfolioUrl ?? undefined,
        linkedinUrl: input.linkedinUrl ?? undefined
      }
    });
  },

  updateIndividualProfile: (userId: string, input: UpdateIndividualInput) => {
    return prisma.individualProfile.update({
      where: { userId },
      data: {
        ...(input.fullName !== undefined && { fullName: input.fullName }),
        ...(input.headline !== undefined && { headline: input.headline }),
        ...(input.bio !== undefined && { bio: input.bio }),
        ...(input.githubUrl !== undefined && { githubUrl: input.githubUrl }),
        ...(input.portfolioUrl !== undefined && { portfolioUrl: input.portfolioUrl }),
        ...(input.linkedinUrl !== undefined && { linkedinUrl: input.linkedinUrl })
      }
    });
  },

  createCompanyProfile: (input: CreateCompanyInput) => {
    return prisma.companyProfile.create({
      data: {
        userId: input.userId,
        companyName: input.companyName,
        website: input.website ?? undefined,
        industry: input.industry ?? undefined,
        description: input.description ?? undefined
      }
    });
  },

  updateCompanyProfile: (userId: string, input: UpdateCompanyInput) => {
    return prisma.companyProfile.update({
      where: { userId },
      data: {
        ...(input.companyName !== undefined && { companyName: input.companyName }),
        ...(input.website !== undefined && { website: input.website }),
        ...(input.industry !== undefined && { industry: input.industry }),
        ...(input.description !== undefined && { description: input.description })
      }
    });
  }
};
