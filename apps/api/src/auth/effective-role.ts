import type { User, UserRole } from '@prisma/client';

export type ProfileMarkers = {
  individualProfile: { id: string } | null;
  companyProfile: { id: string } | null;
};

/**
 * Authoritative effective role for API access: derived from DB role plus
 * required profile rows (individual / company). Mirrors prior behavior in
 * resolve-request-auth and auth.service `toAuthUser`.
 */
export function resolveEffectiveUserRole(
  user: Pick<User, 'role'>,
  profiles: ProfileMarkers
): UserRole | undefined {
  if (user.role === 'ADMIN') {
    return 'ADMIN';
  }
  if (user.role === 'INDIVIDUAL' && profiles.individualProfile) {
    return 'INDIVIDUAL';
  }
  if (user.role === 'COMPANY' && profiles.companyProfile) {
    return 'COMPANY';
  }
  return undefined;
}
