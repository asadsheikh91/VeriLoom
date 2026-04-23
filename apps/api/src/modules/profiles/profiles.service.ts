import type { UserRole } from '@prisma/client';
import { ApiError } from '../../errors/ApiError';
import { profilesRepository } from './profiles.repository';
import type {
  CompanyProfileDto,
  IndividualProfileDto,
  MyProfileDto
} from './profiles.types';
import type {
  CreateCompanyProfileBody,
  CreateIndividualProfileBody,
  UpdateCompanyProfileBody,
  UpdateIndividualProfileBody
} from './profiles.validation';

function toIndividualDto(
  row: NonNullable<Awaited<ReturnType<typeof profilesRepository.findIndividualByUserId>>>
): IndividualProfileDto {
  return {
    id: row.id,
    userId: row.userId,
    fullName: row.fullName,
    headline: row.headline,
    bio: row.bio,
    githubUrl: row.githubUrl,
    portfolioUrl: row.portfolioUrl,
    linkedinUrl: row.linkedinUrl,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

function toCompanyDto(
  row: NonNullable<Awaited<ReturnType<typeof profilesRepository.findCompanyByUserId>>>
): CompanyProfileDto {
  return {
    id: row.id,
    userId: row.userId,
    companyName: row.companyName,
    website: row.website,
    industry: row.industry,
    description: row.description,
    termsAcceptedAt: row.termsAcceptedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export const profilesService = {
  getProfileForUser: async (userId: string, role: UserRole): Promise<MyProfileDto> => {
    if (role === 'INDIVIDUAL') {
      const profile = await profilesRepository.findIndividualByUserId(userId);
      return profile ? toIndividualDto(profile) : null;
    }
    if (role === 'COMPANY') {
      const profile = await profilesRepository.findCompanyByUserId(userId);
      return profile ? toCompanyDto(profile) : null;
    }
    return null;
  },

  createIndividualProfile: async (
    userId: string,
    role: UserRole,
    input: CreateIndividualProfileBody
  ): Promise<IndividualProfileDto> => {
    if (role !== 'INDIVIDUAL') {
      throw new ApiError('Only INDIVIDUAL users can create an individual profile', 403, {
        code: 'FORBIDDEN'
      });
    }
    const existing = await profilesRepository.findIndividualByUserId(userId);
    if (existing) {
      throw new ApiError('Individual profile already exists for this user', 409, {
        code: 'PROFILE_ALREADY_EXISTS'
      });
    }
    const profile = await profilesRepository.createIndividualProfile({
      userId,
      fullName: input.fullName,
      headline: input.headline ?? null,
      bio: input.bio ?? null,
      githubUrl: input.githubUrl ?? null,
      portfolioUrl: input.portfolioUrl ?? null,
      linkedinUrl: input.linkedinUrl ?? null
    });
    return toIndividualDto(profile);
  },

  getIndividualProfileMe: async (userId: string): Promise<IndividualProfileDto | null> => {
    const profile = await profilesRepository.findIndividualByUserId(userId);
    return profile ? toIndividualDto(profile) : null;
  },

  updateIndividualProfileMe: async (
    userId: string,
    role: UserRole,
    input: UpdateIndividualProfileBody
  ): Promise<IndividualProfileDto> => {
    if (role !== 'INDIVIDUAL') {
      throw new ApiError('Only INDIVIDUAL users can update an individual profile', 403, {
        code: 'FORBIDDEN'
      });
    }
    const existing = await profilesRepository.findIndividualByUserId(userId);
    if (!existing) {
      throw new ApiError('Individual profile not found', 404, { code: 'PROFILE_NOT_FOUND' });
    }
    // fullName is excluded from updates — locked after onboarding.
    const profile = await profilesRepository.updateIndividualProfile(userId, {
      headline: input.headline === '' ? null : input.headline,
      bio: input.bio === '' ? null : input.bio,
      githubUrl: input.githubUrl === '' ? null : input.githubUrl,
      portfolioUrl: input.portfolioUrl === '' ? null : input.portfolioUrl,
      linkedinUrl: input.linkedinUrl === '' ? null : input.linkedinUrl
    });
    return toIndividualDto(profile);
  },

  createCompanyProfile: async (
    userId: string,
    role: UserRole,
    input: CreateCompanyProfileBody
  ): Promise<CompanyProfileDto> => {
    if (role !== 'COMPANY') {
      throw new ApiError('Only COMPANY users can create a company profile', 403, {
        code: 'FORBIDDEN'
      });
    }
    const existing = await profilesRepository.findCompanyByUserId(userId);
    if (existing) {
      throw new ApiError('Company profile already exists for this user', 409, {
        code: 'PROFILE_ALREADY_EXISTS'
      });
    }
    const profile = await profilesRepository.createCompanyProfile({
      userId,
      companyName: input.companyName,
      website: input.website ?? null,
      industry: input.industry ?? null,
      description: input.description ?? null
    });
    return toCompanyDto(profile);
  },

  getCompanyProfileMe: async (userId: string): Promise<CompanyProfileDto | null> => {
    const profile = await profilesRepository.findCompanyByUserId(userId);
    return profile ? toCompanyDto(profile) : null;
  },

  updateCompanyProfileMe: async (
    userId: string,
    role: UserRole,
    input: UpdateCompanyProfileBody
  ): Promise<CompanyProfileDto> => {
    if (role !== 'COMPANY') {
      throw new ApiError('Only COMPANY users can update a company profile', 403, {
        code: 'FORBIDDEN'
      });
    }
    const existing = await profilesRepository.findCompanyByUserId(userId);
    if (!existing) {
      throw new ApiError('Company profile not found', 404, { code: 'PROFILE_NOT_FOUND' });
    }
    // companyName is excluded from updates — locked after onboarding.
    const profile = await profilesRepository.updateCompanyProfile(userId, {
      website: input.website === '' ? null : input.website,
      industry: input.industry === '' ? null : input.industry,
      description: input.description === '' ? null : input.description
    });
    return toCompanyDto(profile);
  }
};
