'use client';

import type { ReactNode } from 'react';
import { Inter } from 'next/font/google';
import { useAuth } from '@/providers/AuthProvider';
import { cn } from '@/lib/cn';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
});

export function DashboardLayout({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  if (!user || !user.role) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div
          className="h-10 w-10 animate-spin rounded-full border-2 border-brand border-t-transparent"
          role="status"
          aria-label="Loading dashboard shell"
        />
      </div>
    );
  }

  const isLimeShell = user.role === 'INDIVIDUAL' || user.role === 'COMPANY';

  return (
    <div
      className={cn(
        'flex min-h-screen flex-col',
        isLimeShell
          ? `${inter.className} relative overflow-hidden bg-[#c7f36b] text-[#1f2937]`
          : 'bg-surface text-fg',
      )}
    >
      {isLimeShell ? (
        <>
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#eaffc7] via-[#c7f36b] to-[#92d83e]"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-[#d9f99d]/60 blur-3xl"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute -right-20 bottom-20 h-80 w-80 rounded-full bg-[#bef264]/50 blur-3xl"
            aria-hidden
          />
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.25]"
            style={{
              backgroundImage: 'radial-gradient(#94a3b8 1px, transparent 1px)',
              backgroundSize: '22px 22px',
            }}
            aria-hidden
          />
          <div
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-t from-white/20 to-transparent"
            aria-hidden
          />
        </>
      ) : null}

      <div className={cn('relative z-[1] flex min-h-screen flex-col', isLimeShell && 'min-h-screen')}>
        <TopBar />
        <div className="flex flex-1 justify-center px-3 pb-6 pt-0 sm:px-6">
          <div
            className={cn(
              'flex w-full flex-1 gap-0',
              isLimeShell ? 'max-w-[1440px]' : 'max-w-none',
            )}
          >
            <Sidebar role={user.role} />
            <main
              className={cn(
                'min-w-0 flex-1',
                isLimeShell ? 'p-6 text-[#1f2937]' : 'bg-surface p-6 lg:p-8',
              )}
            >
              {children}
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}
