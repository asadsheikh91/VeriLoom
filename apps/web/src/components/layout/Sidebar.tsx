'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { UserRole } from '@skillproof/shared-types';
import {
  Award,
  BadgeCheck,
  Briefcase,
  Building2,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  PlusCircle,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { ROUTES } from '@skillproof/shared-config';
import { useAuth } from '@/providers/AuthProvider';
import { cn } from '@/lib/cn';

const INDIVIDUAL_PRIMARY: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { href: '/dashboard/individual', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/dashboard/individual/skills', label: 'My Skills', icon: BadgeCheck },
  { href: '/dashboard/individual/submissions', label: 'Projects', icon: FolderKanban },
  { href: '/dashboard/individual/skills', label: 'Certifications', icon: Award },
  { href: '/dashboard/individual/tracks', label: 'Job Matches', icon: Briefcase },
  { href: '/dashboard/individual#messages', label: 'Messages', icon: MessageCircle },
];

const COMPANY_PRIMARY: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { href: '/dashboard/company', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/dashboard/company#post-job', label: 'Post a Job', icon: PlusCircle },
  { href: '/dashboard/company/candidates', label: 'Candidates', icon: Users },
  { href: '/dashboard/company/profile', label: 'Company Profile', icon: Building2 },
];

const ADMIN_LINKS = [
  { href: '/dashboard/admin', label: 'Overview' },
  { href: '/dashboard/admin/users', label: 'Users' },
  { href: '/dashboard/admin/tracks', label: 'Tracks' },
  { href: '/dashboard/admin/tasks', label: 'Tasks' },
  { href: '/dashboard/admin/evaluations', label: 'Evaluations' },
];

function LimeSidebarShell({
  children,
  brandHref = ROUTES.home,
}: {
  children: React.ReactNode;
  brandHref?: string;
}) {
  return (
    <aside className="w-[240px] shrink-0 rounded-r-[24px] border border-[#e5e7eb] border-l-0 bg-white/95 py-6 shadow-[0_18px_40px_rgba(0,0,0,0.08)] backdrop-blur-sm">
      <div className="px-4 pb-6">
        <Link href={brandHref} className="flex items-center gap-2.5 px-2 transition-opacity hover:opacity-90">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm"
            style={{ backgroundColor: '#84cc16' }}
          >
            <ShieldCheck className="h-5 w-5" aria-hidden />
          </span>
          <span className="text-base font-bold tracking-tight text-[#1f2937]">SkillProof</span>
        </Link>
      </div>
      {children}
    </aside>
  );
}

export function Sidebar({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const [hash, setHash] = useState('');

  useEffect(() => {
    setHash(typeof window !== 'undefined' ? window.location.hash : '');
    const onHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  if (role === 'INDIVIDUAL') {
    return (
      <LimeSidebarShell>
        <nav className="flex flex-col gap-0.5 px-3">
          {INDIVIDUAL_PRIMARY.map((item) => {
            const Icon = item.icon;
            const pathOnly = item.href.split('#')[0] ?? item.href;
            const isMessages = item.href.includes('#messages');
            const onIndividualRoot = pathname === '/dashboard/individual';
            let active = false;
            if (isMessages) {
              active = onIndividualRoot && hash === '#messages';
            } else if (item.href === '/dashboard/individual') {
              active = onIndividualRoot && hash !== '#messages';
            } else {
              active =
                pathname === pathOnly ||
                (pathOnly !== '/dashboard/individual' && pathname.startsWith(`${pathOnly}/`));
            }
            return (
              <Link
                key={item.label + item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-[#d9f99d] text-[#365314]'
                    : 'text-[#6b7280] hover:bg-[#f3f4f6] hover:text-[#1f2937]',
                )}
              >
                <Icon className="h-5 w-5 shrink-0 opacity-90" aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mx-4 my-5 border-t border-[#e5e7eb]" />

        <div className="flex flex-col gap-0.5 px-3">
          <Link
            href="/dashboard/individual/profile"
            className={cn(
              'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors',
              pathname.startsWith('/dashboard/individual/profile')
                ? 'bg-[#d9f99d] text-[#365314]'
                : 'text-[#6b7280] hover:bg-[#f3f4f6] hover:text-[#1f2937]',
            )}
          >
            <Settings className="h-5 w-5 shrink-0" aria-hidden />
            Settings
          </Link>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-[#6b7280] transition-colors hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="h-5 w-5 shrink-0" aria-hidden />
            Log Out
          </button>
        </div>
      </LimeSidebarShell>
    );
  }

  if (role === 'COMPANY') {
    const onCompanyRoot = pathname === '/dashboard/company';
    return (
      <LimeSidebarShell>
        <nav className="flex flex-col gap-0.5 px-3">
          {COMPANY_PRIMARY.map((item) => {
            const Icon = item.icon;
            const pathOnly = item.href.split('#')[0] ?? item.href;
            const isPostJob = item.href.includes('#post-job');
            let active = false;
            if (isPostJob) {
              active = onCompanyRoot && hash === '#post-job';
            } else if (item.href === '/dashboard/company') {
              active = onCompanyRoot && hash !== '#post-job';
            } else {
              active =
                pathname === pathOnly ||
                (pathOnly !== '/dashboard/company' && pathname.startsWith(`${pathOnly}/`));
            }
            return (
              <Link
                key={item.label + item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'bg-[#d9f99d] text-[#365314]'
                    : 'text-[#6b7280] hover:bg-[#f3f4f6] hover:text-[#1f2937]',
                )}
              >
                <Icon className="h-5 w-5 shrink-0 opacity-90" aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mx-4 my-5 border-t border-[#e5e7eb]" />

        <div className="flex flex-col gap-0.5 px-3">
          <Link
            href="/dashboard/company/profile"
            className={cn(
              'flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors',
              pathname.startsWith('/dashboard/company/profile')
                ? 'bg-[#d9f99d] text-[#365314]'
                : 'text-[#6b7280] hover:bg-[#f3f4f6] hover:text-[#1f2937]',
            )}
          >
            <Settings className="h-5 w-5 shrink-0" aria-hidden />
            Settings
          </Link>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-[#6b7280] transition-colors hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="h-5 w-5 shrink-0" aria-hidden />
            Log Out
          </button>
        </div>
      </LimeSidebarShell>
    );
  }

  return (
    <aside className="w-64 shrink-0 border-r border-border bg-elevated/50 p-4 dark:bg-elevated/30">
      <nav className="flex flex-col gap-1">
        {ADMIN_LINKS.map((l) => {
          const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                'rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                active
                  ? 'bg-brand-soft text-fg dark:bg-brand-soft/25'
                  : 'text-fg-muted hover:bg-muted-bg hover:text-fg',
              )}
            >
              {l.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
