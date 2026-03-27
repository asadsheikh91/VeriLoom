import type { UserRole } from '@skillproof/shared-types';

declare global {
  interface UserPublicMetadata {
    /** Set in Clerk Dashboard (User → Public metadata) to match SkillProof role guards. */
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
