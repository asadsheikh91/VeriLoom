import type { UserRole } from '@prisma/client';

export type AuthUser = {
  id: string;
  clerkUserId: string;
  email: string | null;
  username: string | null;
  role: UserRole | null;
  roleResolved: boolean;
  onboardingCompleted: boolean;
  onboardingRequired: boolean;
  resolvedRedirect:
    | '/dashboard/individual'
    | '/dashboard/company'
    | '/dashboard/admin'
    | '/onboarding/complete-profile';
  createdAt: Date;
  updatedAt: Date;
};
