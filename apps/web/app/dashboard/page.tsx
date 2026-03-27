'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/providers/AuthProvider';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { getUserRole, resolvePostLoginRedirect } from '@/lib/auth-routing';

export default function DashboardPage() {
  const router = useRouter();
  const { user, isLoading, token } = useAuth();

  useEffect(() => {
    if (isLoading || !user) return;

    const redirect = async () => {
      const role = getUserRole(user.role);
      if (!user.roleResolved || !role) {
        router.replace(resolvePostLoginRedirect(null));
        return;
      }
      if (role === 'INDIVIDUAL') {
        if (!token) {
          router.replace('/dashboard/individual');
          return;
        }
        try {
          await apiRequest<unknown>('/api/profiles/individual/me', { token });
          router.replace('/dashboard/individual');
        } catch (err) {
          if (err instanceof ApiClientError && err.status === 404) {
            router.replace('/dashboard/onboarding/individual');
          } else {
            router.replace('/dashboard/individual');
          }
        }
        return;
      }

      if (role === 'COMPANY') {
        if (!token) {
          router.replace('/dashboard/company');
          return;
        }
        try {
          await apiRequest<unknown>('/api/profiles/company/me', { token });
          router.replace('/dashboard/company');
        } catch (err) {
          if (err instanceof ApiClientError && err.status === 404) {
            router.replace('/dashboard/onboarding/company');
          } else {
            router.replace('/dashboard/company');
          }
        }
        return;
      }

      router.replace('/dashboard/admin');
    };

    void redirect();
  }, [isLoading, user, token, router]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div
        className="h-10 w-10 animate-spin rounded-full border-2 border-brand border-t-transparent"
        role="status"
        aria-label="Loading dashboard"
      />
    </div>
  );
}

