'use client';

import type { ReactNode } from 'react';
import { useAuth } from '@/providers/AuthProvider';
import { LogoMark } from '@/components/brand/Logo';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

export function DashboardLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  if (!user || !user.role) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper" role="status" aria-label="Loading">
        <LogoMark className="h-10 w-10 animate-pulse" halo="#F5F6F4" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper text-ink md:flex">
      <Sidebar role={user.role} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main className="flex-1 px-5 py-8 sm:px-8 lg:px-10">{children}</main>
      </div>
    </div>
  );
}
