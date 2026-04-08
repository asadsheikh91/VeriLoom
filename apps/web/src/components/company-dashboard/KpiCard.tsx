'use client';

import type { LucideIcon } from 'lucide-react';

type KpiCardProps = {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  accentClass: string;
};

export function KpiCard({ title, value, subtitle, icon: Icon, accentClass }: KpiCardProps) {
  return (
    <div className="rounded-2xl border border-[#e5e7eb] bg-white p-5 shadow-[0_8px_30px_rgba(0,0,0,0.06)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#6b7280]">{title}</p>
          <p className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-[#1f2937] sm:text-3xl">
            {value}
          </p>
          {subtitle ? <p className="mt-1 text-xs text-[#6b7280]">{subtitle}</p> : null}
        </div>
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${accentClass}`}
        >
          <Icon className="h-5 w-5" aria-hidden />
        </div>
      </div>
    </div>
  );
}
