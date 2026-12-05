'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { UserRole } from '@veriloom/shared-types';
import {
  BadgeCheck,
  Building2,
  ClipboardList,
  FolderKanban,
  Gavel,
  LayoutDashboard,
  ListChecks,
  LogOut,
  PlusCircle,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { ROUTES } from '@veriloom/shared-config';
import { useAuth } from '@/providers/AuthProvider';
import { Logo } from '@/components/brand/Logo';
import { Avatar } from '@/components/ui/primitives';
import { cn } from '@/lib/cn';

type NavItem = { href: string; label: string; icon: LucideIcon; exact?: boolean };

const NAV: Record<UserRole, { label: string; items: NavItem[]; settings?: string }> = {
  INDIVIDUAL: {
    label: 'Candidate',
    settings: '/dashboard/individual/profile',
    items: [
      { href: '/dashboard/individual', label: 'Overview', icon: LayoutDashboard, exact: true },
      { href: '/dashboard/individual/jobs', label: 'Challenges', icon: ClipboardList },
      { href: '/dashboard/individual/submissions', label: 'My submissions', icon: FolderKanban },
      { href: '/dashboard/individual/skills', label: 'Verified skills', icon: BadgeCheck },
    ],
  },
  COMPANY: {
    label: 'Hiring',
    settings: '/dashboard/company/profile',
    items: [
      { href: '/dashboard/company', label: 'Overview', icon: LayoutDashboard, exact: true },
      { href: '/dashboard/company/jobs/new', label: 'Post a challenge', icon: PlusCircle },
      { href: '/dashboard/company/candidates', label: 'Candidates', icon: Users },
      { href: '/dashboard/company/profile', label: 'Company profile', icon: Building2 },
    ],
  },
  ADMIN: {
    label: 'Admin',
    items: [
      { href: '/dashboard/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
      { href: '/dashboard/admin/users', label: 'Users', icon: Users },
      { href: '/dashboard/admin/job-postings', label: 'Challenges', icon: ClipboardList },
      { href: '/dashboard/admin/job-evaluations', label: 'Interview review', icon: Gavel },
      { href: '/dashboard/admin/job-evaluations/requests', label: 'Requests', icon: ListChecks },
      { href: '/dashboard/admin/tracks', label: 'Tracks', icon: FolderKanban },
      { href: '/dashboard/admin/tasks', label: 'Tasks', icon: ClipboardList },
    ],
  },
};

function isActive(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function Sidebar({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const cfg = NAV[role];
  const name = user?.username ?? user?.clerkUserId ?? 'Account';

  // On sub-routes of a longer item (e.g. /jobs/new under Post a challenge), only the most specific wins.
  const activeHref = [...cfg.items]
    .filter((i) => isActive(pathname, i))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <>
      {/* ── Desktop ──────────────────────────────────────────── */}
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col border-r border-line bg-white md:flex">
        <div className="px-6 pb-7 pt-6">
          <Link href={ROUTES.home} aria-label="Veriloom home" className="inline-block">
            <Logo size="md" />
          </Link>
        </div>

        <p className="px-6 pb-2 text-[12px] font-medium text-ink-4">{cfg.label}</p>

        <nav className="flex flex-col gap-0.5 px-3">
          {cfg.items.map((item) => {
            const Icon = item.icon;
            const active = item.href === activeHref;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-[14px] font-medium transition-colors',
                  active ? 'bg-ink text-white' : 'text-ink-3 hover:bg-paper hover:text-ink',
                )}
              >
                <Icon className={cn('h-[18px] w-[18px] shrink-0', active ? 'text-signal' : 'text-ink-4')} aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-line p-3">
          <div className="flex items-center gap-3 rounded-lg px-3 py-2.5">
            <Avatar name={name} />
            <div className="min-w-0">
              <p className="truncate text-[13.5px] font-semibold leading-tight text-ink">{name}</p>
              <p className="text-[12px] capitalize text-ink-4">{role.toLowerCase()}</p>
            </div>
          </div>
          <div className="mt-1 flex flex-col gap-0.5">
            {cfg.settings ? (
              <Link
                href={cfg.settings}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium text-ink-3 transition-colors hover:bg-paper hover:text-ink"
              >
                <Settings className="h-[18px] w-[18px] text-ink-4" aria-hidden />
                Settings
              </Link>
            ) : null}
            <button
              type="button"
              onClick={logout}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[13.5px] font-medium text-ink-3 transition-colors hover:bg-paper hover:text-ink"
            >
              <LogOut className="h-[18px] w-[18px] text-ink-4" aria-hidden />
              Switch role
            </button>
          </div>
        </div>
      </aside>

      {/* ── Mobile ───────────────────────────────────────────── */}
      <div className="border-b border-line bg-white md:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href={ROUTES.home} aria-label="Veriloom home">
            <Logo size="sm" />
          </Link>
          <button type="button" onClick={logout} className="text-[13px] font-medium text-ink-3">
            Switch role
          </button>
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3">
          {cfg.items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'shrink-0 rounded-lg px-3 py-1.5 text-[13px] font-medium',
                item.href === activeHref ? 'bg-ink text-white' : 'text-ink-3',
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}
