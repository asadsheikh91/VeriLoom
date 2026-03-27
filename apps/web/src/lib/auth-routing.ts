import type { UserRole } from '@skillproof/shared-types';

export const resolvePostLoginRedirect = (role: UserRole | null | undefined) => {
  if (role === 'INDIVIDUAL') return '/dashboard/individual' as const;
  if (role === 'COMPANY') return '/dashboard/company' as const;
  if (role === 'ADMIN') return '/dashboard/admin' as const;
  return '/onboarding/complete-profile' as const;
};

export const getUserRole = (role: UserRole | null | undefined): UserRole | null => {
  if (role === 'INDIVIDUAL' || role === 'COMPANY' || role === 'ADMIN') return role;
  return null;
};
