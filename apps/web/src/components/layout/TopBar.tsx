'use client';

import { Fragment } from 'react';
import { usePathname } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-/i;

/** `/dashboard/company/jobs/<uuid>/evaluations` → ["Company", "Jobs", "…", "Evaluations"] */
function crumbs(pathname: string): string[] {
  return pathname
    .split('/')
    .filter(Boolean)
    .filter((s) => s !== 'dashboard')
    .map((s) => (UUID.test(s) ? '…' : s.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())));
}

export function TopBar() {
  const pathname = usePathname();
  const { user } = useAuth();
  if (!user) return null;

  const trail = crumbs(pathname);

  return (
    <header className="sticky top-0 z-20 hidden h-14 shrink-0 items-center justify-between border-b border-line bg-paper/90 px-8 backdrop-blur-sm md:flex lg:px-10">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13.5px]">
        {trail.map((c, i) => (
          <Fragment key={`${c}-${i}`}>
            {i > 0 ? <ChevronRight className="h-3.5 w-3.5 text-ink-4" aria-hidden /> : null}
            <span className={i === trail.length - 1 ? 'font-semibold text-ink' : 'text-ink-3'}>{c}</span>
          </Fragment>
        ))}
      </nav>

      <div className="flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-[12.5px] font-medium text-ink-2 shadow-sm">
        <span className="h-1.5 w-1.5 rounded-full bg-signal ring-2 ring-moss-2/30" aria-hidden />
        {user.username ?? user.clerkUserId}
      </div>
    </header>
  );
}
