import { authRepository } from './auth.repository';
import type { AuthUser } from './auth.types';
import { ApiError } from '../../errors/ApiError';
import type { UserRole } from '@prisma/client';
import { config } from '../../config';
import { getSafeDbTarget } from '../../utils/db-target';
import { resolveEffectiveUserRole } from '../../auth/effective-role';
import { mirrorProfileCompletionToClerk, mirrorRoleSelectionToClerk } from '../../auth/clerk-express-gateway';

const dashboardByRole: Record<UserRole, '/dashboard/individual' | '/dashboard/company' | '/dashboard/admin'> =
  {
    INDIVIDUAL: '/dashboard/individual',
    COMPANY: '/dashboard/company',
    ADMIN: '/dashboard/admin'
  };

const toAuthUser = (user: NonNullable<Awaited<ReturnType<typeof authRepository.findByClerkUserId>>>) => {
  const effective = resolveEffectiveUserRole(user, {
    individualProfile: user.individualProfile,
    companyProfile: user.companyProfile
  });
  const role = effective ?? null;
  return {
    id: user.id,
    clerkUserId: user.clerkUserId,
    username: user.username,
    role,
    roleResolved: Boolean(role),
    onboardingCompleted: Boolean(role),
    onboardingRequired: !role,
    resolvedRedirect: role ? dashboardByRole[role] : '/onboarding/complete-profile',
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  } satisfies AuthUser;
};

export const authService = {
  getUserById: async (localUserId: string): Promise<AuthUser | null> => {
    const user = await authRepository.findByIdWithProfileMarkers(localUserId);
    if (!user) return null;
    return toAuthUser(user);
  },
  getUserByClerkUserId: async (clerkUserId: string): Promise<AuthUser | null> => {
    const user = await authRepository.findByClerkUserId(clerkUserId);
    if (!user) return null;
    return toAuthUser(user);
  },
  resolveRole: async (input: {
    localUserId: string;
    clerkUserId: string;
    role: 'INDIVIDUAL' | 'COMPANY';
  }): Promise<AuthUser> => {
    const user = await authRepository.findById(input.localUserId);
    if (!user) {
      throw new ApiError('User not found', 404, { code: 'USER_NOT_FOUND' });
    }
    if (user.role === 'ADMIN') {
      throw new ApiError('Admin role cannot be overwritten through onboarding', 403, {
        code: 'FORBIDDEN'
      });
    }

    await authRepository.updateRole(user.id, input.role);
    await mirrorRoleSelectionToClerk({
      clerkUserId: input.clerkUserId,
      localUserId: user.id,
      role: input.role
    });

    const resolved = await authRepository.findByClerkUserId(input.clerkUserId);
    if (!resolved) {
      throw new ApiError('User not found after role update', 404, { code: 'USER_NOT_FOUND' });
    }
    return toAuthUser(resolved);
  },
  completeProfile: async (input: {
    localUserId: string;
    clerkUserId: string;
    role: 'INDIVIDUAL' | 'COMPANY';
    fullName: string;
    companyName?: string;
  }): Promise<AuthUser> => {
    console.info('[auth.complete-profile] start', {
      localUserId: input.localUserId,
      clerkUserId: input.clerkUserId,
      role: input.role,
      dbTarget: getSafeDbTarget(config.databaseUrl)
    });
    const user = await authRepository.findById(input.localUserId);
    if (!user) {
      throw new ApiError('User not found', 404, { code: 'USER_NOT_FOUND' });
    }
    if (user.role === 'ADMIN') {
      throw new ApiError('Admin profile cannot be completed through user onboarding', 403, {
        code: 'FORBIDDEN'
      });
    }

    const saved = await authRepository.completeProfile({
      localUserId: input.localUserId,
      role: input.role,
      fullName: input.fullName,
      companyName: input.companyName
    });
    console.info('[auth.complete-profile] db-save-success', {
      localUserId: input.localUserId,
      role: input.role,
      savedUserId: saved?.id ?? null,
      hasIndividualProfile: Boolean(saved?.individualProfile),
      hasCompanyProfile: Boolean(saved?.companyProfile)
    });
    if (!saved) {
      throw new ApiError('User not found after onboarding save', 404, { code: 'USER_NOT_FOUND' });
    }

    console.info('[auth.complete-profile] clerk-sync:start', {
      clerkUserId: input.clerkUserId,
      role: input.role
    });
    await mirrorProfileCompletionToClerk({
      clerkUserId: input.clerkUserId,
      localUserId: user.id,
      role: input.role
    });
    console.info('[auth.complete-profile] clerk-sync:done', {
      clerkUserId: input.clerkUserId
    });

    const resolved = await authRepository.findByClerkUserId(input.clerkUserId);
    if (!resolved) {
      throw new ApiError('User not found after onboarding metadata sync', 404, {
        code: 'USER_NOT_FOUND'
      });
    }
    const authUser = toAuthUser(resolved);
    console.info('[auth.complete-profile] redirect-target', {
      target: authUser.resolvedRedirect,
      role: authUser.role
    });
    return authUser;
  }
};
