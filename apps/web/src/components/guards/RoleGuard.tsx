'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ROUTES } from '@veriloom/shared-config';
import { useAuth } from '@/providers/AuthProvider';
import type { UserRole } from '@veriloom/shared-types';

export function RoleGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: ReactNode;
}) {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const redirectLoginRef = useRef(false);

  useEffect(() => {
    if (isLoading || user || redirectLoginRef.current) return;
    redirectLoginRef.current = true;
    router.replace(ROUTES.login);
  }, [isLoading, user, router]);

  useEffect(() => {
    if (isLoading || !user) return;
    if (!user.roleResolved || !user.role) {
      console.info('[role-guard] redirect:incomplete-onboarding', {
        roleResolved: user.roleResolved,
        role: user.role
      });
      router.replace('/onboarding/complete-profile');
    }
  }, [isLoading, user, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div
          className="h-10 w-10 animate-spin rounded-full border-2 border-brand border-t-transparent"
          role="status"
          aria-label="Loading"
        />
      </div>
    );
  }
  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div
          className="h-10 w-10 animate-spin rounded-full border-2 border-brand border-t-transparent"
          role="status"
          aria-label="Redirecting"
        />
      </div>
    );
  }
  if (!user.roleResolved || !user.role) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div
          className="h-10 w-10 animate-spin rounded-full border-2 border-brand border-t-transparent"
          role="status"
          aria-label="Redirecting to onboarding"
        />
      </div>
    );
  }
  if (!allowedRoles.includes(user.role)) {
    return (
      <main className="min-h-screen bg-surface px-4 py-16">
        <div className="mx-auto max-w-lg rounded-shell border border-border bg-elevated p-8 text-center shadow-card">
          <h1 className="text-2xl font-bold text-fg">Access restricted</h1>
          <p className="mt-3 text-fg-muted">
            You don&apos;t have permission to view this page.
          </p>
          <Link
            href={ROUTES.dashboard}
            className="mt-8 inline-flex items-center justify-center rounded-full bg-brand px-6 py-3 text-sm font-semibold text-brand-fg shadow-brand transition hover:bg-brand-hover"
          >
            Back to dashboard
          </Link>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
