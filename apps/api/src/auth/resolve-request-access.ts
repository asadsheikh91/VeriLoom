import type { Request } from 'express';
import type { UserRole } from '@prisma/client';
import { prisma } from '../db/prisma';
import { ApiError } from '../errors/ApiError';
import { logger } from '../utils/logger';
import { resolveEffectiveUserRole } from './effective-role';
import { readClerkAccessContext } from './clerk-express-gateway';

export type ResolvedRequestAccess = {
  userId: string;
  clerkUserId: string;
  role?: UserRole;
  roleResolved: boolean;
};

/**
 * Authentication: verified session → external subject id (today: Clerk user id from JWT).
 * Authorization: DB User + profiles only.
 * Provisioning: new User rows may copy email/display from **session claims only** (no Clerk Users API).
 */
export async function resolveRequestAccess(req: Request): Promise<ResolvedRequestAccess> {
  const access = readClerkAccessContext(req);

  if (!access) {
    throw new ApiError('Unauthorized', 401, { code: 'UNAUTHORIZED' });
  }

  const { clerkUserId, provisioningEmail, provisioningDisplayName } = access;

  const existingUser = await prisma.user.findUnique({
    where: { clerkUserId }
  });

  // Create new user row, or patch email on existing rows that are missing it.
  // Email is sourced from the JWT claim added in step 1 of the Clerk migration.
  // We never overwrite a non-null email — the claim is only used to fill gaps.
  let provisionedUser = existingUser
    ? existingUser
    : await prisma.user.create({
        data: {
          clerkUserId,
          email: provisioningEmail,
          username: provisioningDisplayName
        }
      });

  if (existingUser && !existingUser.email && provisioningEmail) {
    provisionedUser = await prisma.user.update({
      where: { id: existingUser.id },
      data: { email: provisioningEmail }
    });
  }

  if (provisionedUser.bannedAt) {
    throw new ApiError(
      provisionedUser.banReason?.trim()
        ? `Account suspended: ${provisionedUser.banReason.trim()}`
        : 'Account suspended',
      403,
      { code: 'ACCOUNT_SUSPENDED' }
    );
  }

  const [individualProfile, companyProfile] = await Promise.all([
    prisma.individualProfile.findUnique({ where: { userId: provisionedUser.id } }),
    prisma.companyProfile.findUnique({ where: { userId: provisionedUser.id } })
  ]);

  const resolvedRole = resolveEffectiveUserRole(provisionedUser, {
    individualProfile,
    companyProfile
  });
  const roleResolved = Boolean(resolvedRole);

  logger.info('Resolved local user auth', {
    localUserId: provisionedUser.id,
    clerkUserId,
    role: resolvedRole ?? null,
    roleResolved,
    isNewUser: !existingUser
  });

  return { userId: provisionedUser.id, clerkUserId, role: resolvedRole, roleResolved };
}
