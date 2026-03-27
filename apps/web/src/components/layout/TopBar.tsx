'use client';

import Link from 'next/link';
import { Bell, Mail, MessageSquare, ShieldCheck } from 'lucide-react';
import { ROUTES } from '@skillproof/shared-config';
import { useAuth } from '@/providers/AuthProvider';
import { ThemeToggle } from '@/components/theme/ThemeToggle';

function initialsFromName(name: string) {
  const parts = name.split(/[._\-\s]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]!}${parts[1]![0]!}`.toUpperCase();
  }
  return (parts[0] ?? '?').slice(0, 2).toUpperCase() || '?';
}

export function TopBar() {
  const { user, logout } = useAuth();

  if (!user) return null;
  const userLabel = user.username ?? user.clerkUserId;

  if (user.role === 'INDIVIDUAL' || user.role === 'COMPANY') {
    const initials = initialsFromName(userLabel);
    return (
      <header
        className="relative z-[2] flex h-[88px] shrink-0 items-center justify-between border-b border-[#e5e7eb]/80 bg-white/85 px-4 backdrop-blur-md sm:px-6 lg:px-8"
      >
        <Link
          href={ROUTES.home}
          className="flex items-center gap-3 rounded-2xl py-1 pr-2 transition-opacity hover:opacity-90"
        >
          <span
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-md"
            style={{ backgroundColor: '#84cc16' }}
          >
            <ShieldCheck className="h-6 w-6" aria-hidden />
          </span>
          <span className="text-lg font-bold tracking-tight text-[#1f2937]">SkillProof</span>
        </Link>

        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            aria-label="Notifications"
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-[#6b7280] transition hover:bg-[#f3f4f6] hover:text-[#1f2937]"
          >
            <Bell className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Inbox"
            className="relative flex h-11 w-11 items-center justify-center rounded-2xl text-[#6b7280] transition hover:bg-[#f3f4f6] hover:text-[#1f2937]"
          >
            <Mail className="h-5 w-5" />
            <span
              className="absolute right-1.5 top-1.5 flex h-4 min-w-[1rem] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
              style={{ backgroundColor: '#3b82f6' }}
            >
              2
            </span>
          </button>
          <button
            type="button"
            aria-label="Messages"
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-[#6b7280] transition hover:bg-[#f3f4f6] hover:text-[#1f2937]"
          >
            <MessageSquare className="h-5 w-5" />
          </button>
          <div className="mx-1 hidden h-8 w-px bg-[#e5e7eb] sm:block" aria-hidden />
          <button
            type="button"
            className="ml-1 flex items-center gap-3 rounded-2xl border border-[#e5e7eb] bg-white py-1.5 pl-1.5 pr-3 transition hover:bg-[#f9fafb]"
          >
            <span
              className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold text-white"
              style={{ backgroundColor: '#65a30d' }}
            >
              {initials}
            </span>
            <span className="hidden text-left text-sm font-semibold text-[#1f2937] lg:block">
              {userLabel}
            </span>
          </button>
        </div>
      </header>
    );
  }

  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-elevated/80 px-4 backdrop-blur-md dark:bg-elevated/60 lg:px-6">
      <div className="flex items-center gap-6">
        <Link
          href={ROUTES.home}
          className="flex items-center gap-2 rounded-xl py-1 pr-2 transition-opacity hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-logo-bg text-logo-fg shadow-md">
            <ShieldCheck className="h-5 w-5" aria-hidden />
          </span>
          <span className="hidden font-bold tracking-tight text-fg sm:inline">SkillProof</span>
        </Link>
        <div className="hidden border-l border-border pl-6 sm:block">
          <div className="text-sm font-medium text-fg">{userLabel}</div>
          <div className="text-xs capitalize text-fg-subtle">{(user.role ?? 'admin').toLowerCase()}</div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <ThemeToggle />
        <button
          type="button"
          onClick={logout}
          className="rounded-full bg-fg px-4 py-2 text-sm font-semibold text-surface transition hover:opacity-90 dark:bg-brand dark:text-brand-fg dark:hover:bg-brand-hover"
        >
          Log out
        </button>
      </div>
    </header>
  );
}
