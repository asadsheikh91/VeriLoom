import type { Request } from 'express';
import type { UserRole } from '@prisma/client';
import { getAuth, clerkClient } from '@clerk/express';
import { logger } from '../utils/logger';

const resolvePreferredUsername = (input: {
  username?: string | null;
  firstName?: string | null;
  lastName?: string | null;
}) => {
  if (input.username && input.username.trim().length > 0) return input.username.trim();
  const fullName = [input.firstName, input.lastName].filter(Boolean).join(' ').trim();
  return fullName.length > 0 ? fullName : null;
};

export type ClerkProvisioningSnapshot = {
  username: string | null;
  provider: string | null;
  clerkCreatedAt: Date | null;
  /** Claimed role from Clerk metadata — informational only; not used for API auth. */
  publicMetadataRole: UserRole | undefined;
  roleResolvedFlag: boolean | null;
};

/** Clerk session → external user id (authentication only). */
export function readClerkSessionUserId(req: Request): string | null {
  const { userId } = getAuth(req);
  return userId ?? null;
}

/**
 * Fetch Clerk profile fields used for local user provisioning and mirror sync.
 * Returns null when the Clerk API call fails (local auth still proceeds with null username).
 */
export async function fetchClerkProvisioningSnapshot(
  clerkUserId: string
): Promise<ClerkProvisioningSnapshot | null> {
  try {
    const clerkUser = await clerkClient.users.getUser(clerkUserId);
    const username = resolvePreferredUsername({
      username: clerkUser.username,
      firstName: clerkUser.firstName,
      lastName: clerkUser.lastName
    });
    const provider = clerkUser.externalAccounts[0]?.provider || null;
    const clerkCreatedAt = new Date(clerkUser.createdAt);
    const metadataRole = clerkUser.publicMetadata?.role;
    const publicMetadataRole =
      metadataRole === 'INDIVIDUAL' || metadataRole === 'COMPANY' || metadataRole === 'ADMIN'
        ? metadataRole
        : undefined;
    const roleResolved = clerkUser.privateMetadata?.roleResolved;
    const roleResolvedFlag = typeof roleResolved === 'boolean' ? roleResolved : null;

    return {
      username,
      provider,
      clerkCreatedAt,
      publicMetadataRole,
      roleResolvedFlag
    };
  } catch (error) {
    logger.warn('Could not fetch Clerk user profile for provisioning', {
      clerkUserId,
      reason: error instanceof Error ? error.message : 'unknown'
    });
    return null;
  }
}

/** Push DB-canonical access state into Clerk public/private metadata (UX / JWT claims only). */
export async function mirrorAccessStateToClerk(input: {
  clerkUserId: string;
  localUserId: string;
  roleResolved: boolean;
  resolvedRole: UserRole | undefined;
}): Promise<void> {
  const { clerkUserId, localUserId, roleResolved, resolvedRole } = input;
  await clerkClient.users.updateUserMetadata(clerkUserId, {
    ...(roleResolved
      ? {
          publicMetadata: {
            role: resolvedRole
          }
        }
      : {
          publicMetadata: {
            role: null
          }
        }),
    privateMetadata: {
      appUserId: localUserId,
      roleResolved,
      onboardingCompleted: roleResolved,
      syncedAt: new Date().toISOString()
    }
  });
}

/** After role selection onboarding step — DB is already updated; Clerk mirrors for session UX. */
export async function mirrorRoleSelectionToClerk(input: {
  clerkUserId: string;
  localUserId: string;
  role: Exclude<UserRole, 'ADMIN'>;
}): Promise<void> {
  await clerkClient.users.updateUserMetadata(input.clerkUserId, {
    publicMetadata: {
      role: input.role
    },
    privateMetadata: {
      appUserId: input.localUserId,
      roleResolved: true,
      roleResolvedAt: new Date().toISOString()
    }
  });
}

/** After profile completion — DB is already updated; Clerk mirrors for session UX. */
export async function mirrorProfileCompletionToClerk(input: {
  clerkUserId: string;
  localUserId: string;
  role: Exclude<UserRole, 'ADMIN'>;
}): Promise<void> {
  await clerkClient.users.updateUserMetadata(input.clerkUserId, {
    publicMetadata: {
      role: input.role
    },
    privateMetadata: {
      appUserId: input.localUserId,
      roleResolved: true,
      onboardingCompleted: true,
      onboardingCompletedAt: new Date().toISOString()
    }
  });
}
