import type { Request } from 'express';
import { getAuth, clerkClient } from '@clerk/express';

/**
 * All Clerk SDK usage for the API is confined to this module.
 * - Session verification: `getAuth(req)` only (JWT already verified by clerkMiddleware).
 * - Optional IdP account lifecycle: delete user in Clerk when we remove them locally.
 *
 * We do not call Clerk's Users API to load profile/name/email for normal requests.
 * First-time provisioning may read email/display hints from **session JWT claims only**.
 */

export type ClerkAccessContext = {
  clerkUserId: string;
  /** From verified session claims only; used when inserting a new `User` row. */
  provisioningEmail: string | null;
  provisioningDisplayName: string | null;
};

const pickString = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  return s.length ? s : null;
};

const provisioningHintsFromSessionClaims = (
  claims: Record<string, unknown> | null | undefined
): { email: string | null; displayName: string | null } => {
  if (!claims) {
    return { email: null, displayName: null };
  }

  let email =
    pickString(claims.email) ??
    pickString(claims.primary_email_address) ??
    pickString(claims.primaryEmailAddress);

  if (!email && Array.isArray(claims.email_addresses)) {
    const first = claims.email_addresses[0] as { email_address?: unknown } | undefined;
    email = pickString(first?.email_address);
  }

  const fromGivenFamily = [pickString(claims.given_name), pickString(claims.family_name)]
    .filter(Boolean)
    .join(' ')
    .trim();
  const fromFirstLast = [pickString(claims.first_name), pickString(claims.last_name)]
    .filter(Boolean)
    .join(' ')
    .trim();
  const fromClerkCamel = [pickString(claims.firstName), pickString(claims.lastName)]
    .filter(Boolean)
    .join(' ')
    .trim();

  const displayName =
    pickString(claims.name) ||
    (fromGivenFamily.length ? fromGivenFamily : null) ||
    (fromFirstLast.length ? fromFirstLast : null) ||
    pickString(claims.username) ||
    (fromClerkCamel.length ? fromClerkCamel : null) ||
    null;

  return {
    email,
    displayName
  };
};

/**
 * Single entry point for Express request auth: verified session + Clerk user id + optional claim hints.
 */
export function readClerkAccessContext(req: Request): ClerkAccessContext | null {
  const auth = getAuth(req);
  const clerkUserId = auth.userId ?? null;

  if (!clerkUserId) {
    return null;
  }

  const claims = auth.sessionClaims as Record<string, unknown> | null | undefined;
  const hints = provisioningHintsFromSessionClaims(claims ?? null);

  return {
    clerkUserId,
    provisioningEmail: hints.email,
    provisioningDisplayName: hints.displayName
  };
}

/**
 * Delete the user's account in Clerk (moderation). DB row must be removed separately.
 */
export async function deleteClerkUserAccount(clerkUserId: string): Promise<void> {
  await clerkClient.users.deleteUser(clerkUserId);
}

/** Re-export so `app.ts` only imports Clerk wiring from this module. */
export { clerkMiddleware } from '@clerk/express';
