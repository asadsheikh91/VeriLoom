'use client';

import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ProtectedRoute } from '@/components/guards/ProtectedRoute';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { useAuth } from '@/providers/AuthProvider';

export default function DashboardLayoutWrapper({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (isLoading || !user) return;
    if (!user.roleResolved || !user.role) {
      console.info('[dashboard-layout] redirect:missing-role-or-onboarding', {
        roleResolved: user.roleResolved,
        role: user.role
      });
      router.replace('/onboarding/complete-profile');
    }
  }, [isLoading, user, router]);

  if (isLoading || !user || !user.roleResolved || !user.role) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div
          className="h-10 w-10 animate-spin rounded-full border-2 border-brand border-t-transparent"
          role="status"
          aria-label="Resolving account role"
        />
      </div>
    );
  }

  return (
    <ProtectedRoute>
      <DashboardLayout>{children}</DashboardLayout>
    </ProtectedRoute>
  );
}

