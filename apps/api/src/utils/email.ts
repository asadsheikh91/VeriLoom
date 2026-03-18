/**
 * Normalizes email for storage and lookup: trim whitespace, lowercase.
 * Single source of truth for auth/data layer email consistency.
 */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
