import type { UserRole } from '@veriloom/shared-types';

/**
 * Typings for Clerk Dashboard / JWT shape only.
 * VeriLoom authorization uses `/api/auth/me` and DB roles — not Clerk metadata claims.
 */
declare global {
  interface UserPublicMetadata {
    role?: UserRole;
  }

  interface CustomJwtSessionClaims {
    metadata?: {
      role?: UserRole;
    };
    public_metadata?: {
      role?: UserRole;
    };
  }
}

export {};
