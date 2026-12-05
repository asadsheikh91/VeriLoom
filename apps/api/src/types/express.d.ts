import type { UserRole } from '@veriloom/shared-types';

declare global {
  namespace Express {
    interface Request {
      /** DB-resolved subject + role (Clerk only proves identity; role comes from User + profiles). */
      localAuth?: {
        userId: string;
        clerkUserId: string;
        role?: UserRole;
        roleResolved?: boolean;
      };
      validated?: {
        body?: unknown;
        query?: unknown;
        params?: Record<string, string>;
      };
    }
  }
}

export {};
