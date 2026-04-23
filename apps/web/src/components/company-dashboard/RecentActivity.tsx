'use client';

import { formatDateTime } from '@/lib/format-date';
import type { ActivityItem } from '@/types/company-dashboard';

const LABELS: Record<string, string> = {
  job_created: 'Job posted',
  application: 'Application',
  task_attempt: 'Task attempt',
  evaluation_completed: 'Evaluation'
};

export function RecentActivity({ items }: { items: ActivityItem[] }) {
  if (!items.length) {
    return (
      <section className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-[#1f2937]">Recent activity</h2>
        <p className="mt-3 text-sm text-[#6b7280]">Activity will show as candidates engage.</p>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-[#1f2937]">Recent activity</h2>
      <ul className="mt-4 divide-y divide-[#f3f4f6]">
        {items.map((item) => (
          <li key={`${item.kind}-${item.refId}-${item.at}`} className="flex flex-wrap gap-2 py-3 first:pt-0">
            <span className="text-xs font-semibold uppercase text-[#84cc16]">
              {LABELS[item.kind] ?? item.kind}
            </span>
            <span className="flex-1 text-sm text-[#1f2937]">{item.title}</span>
            {item.detail ? <span className="text-sm text-[#6b7280]">{item.detail}</span> : null}
            <time className="text-xs text-[#9ca3af]" dateTime={item.at}>
              {formatDateTime(item.at)}
            </time>
          </li>
        ))}
      </ul>
    </section>
  );
}
