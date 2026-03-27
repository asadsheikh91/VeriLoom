import type { Request } from 'express';
import type { UserRole } from '@prisma/client';
import { prisma } from '../db/prisma';
import { ApiError } from '../errors/ApiError';
import { logger } from '../utils/logger';
import { resolveEffectiveUserRole } from './effective-role';
import {
  fetchClerkProvisioningSnapshot,
  mirrorAccessStateToClerk,
  readClerkSessionUserId
} from './clerk-express-gateway';

export type ResolvedRequestAccess = {
  userId: string;
  clerkUserId: string;
  role?: UserRole;
  roleResolved: boolean;
};

/**
 * Authentication: Clerk session. Authorization context: DB user + profiles.
 * Provisions a local user row on first sight; keeps Clerk metadata mirrored from DB for UX only.
 */
export async function resolveRequestAccess(req: Request): Promise<ResolvedRequestAccess> {
  const clerkUserId = readClerkSessionUserId(req);

  if (!clerkUserId) {
    throw new ApiError('Unauthorized', 401, { code: 'UNAUTHORIZED' });
  }

  const existingUser = await prisma.user.findUnique({
    where: { clerkUserId }
  });

  const clerkSnapshot = await fetchClerkProvisioningSnapshot(clerkUserId);
  const usernameFromClerk = clerkSnapshot?.username ?? null;

  const provisionedUser = existingUser
    ? await prisma.user.update({
        where: { id: existingUser.id },
        data: {
          username: usernameFromClerk ?? undefined
        }
      })
    : await prisma.user.create({
        data: {
          clerkUserId,
          username: usernameFromClerk
        }
      });

  const [individualProfile, companyProfile] = await Promise.all([
    prisma.individualProfile.findUnique({ where: { userId: provisionedUser.id } }),
    prisma.companyProfile.findUnique({ where: { userId: provisionedUser.id } })
  ]);

  const resolvedRole = resolveEffectiveUserRole(provisionedUser, {
    individualProfile,
    companyProfile
  });
  const roleResolved = Boolean(resolvedRole);

  const clerkRole = clerkSnapshot?.publicMetadataRole;
  const clerkRoleResolvedFlag = clerkSnapshot?.roleResolvedFlag;

  const shouldMarkUnresolved = !roleResolved && (clerkRoleResolvedFlag !== false || clerkRole);
  const shouldMarkResolved =
    roleResolved &&
    (clerkRole !== resolvedRole || clerkRoleResolvedFlag !== true || !existingUser);

  if (shouldMarkResolved || shouldMarkUnresolved) {
    try {
      await mirrorAccessStateToClerk({
        clerkUserId,
        localUserId: provisionedUser.id,
        roleResolved,
        resolvedRole
      });
    } catch (error) {
      logger.warn('Failed to sync Clerk role/onboarding metadata', {
        clerkUserId,
        localUserId: provisionedUser.id,
        reason: error instanceof Error ? error.message : 'unknown'
      });
    }
  }

  logger.info('Resolved local user auth', {
    localUserId: provisionedUser.id,
    clerkUserId,
    role: resolvedRole ?? null,
    roleResolved,
    provider: clerkSnapshot?.provider ?? null,
    clerkCreatedAt: clerkSnapshot?.clerkCreatedAt?.toISOString() ?? null
  });

  return { userId: provisionedUser.id, clerkUserId, role: resolvedRole, roleResolved };
}
