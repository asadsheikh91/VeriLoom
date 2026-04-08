'use client';

import type { CompanyDashboardFunnel } from '@/types/company-dashboard';

const ROWS: { key: keyof CompanyDashboardFunnel; label: string }[] = [
  { key: 'jobsViewed', label: 'Job views' },
  { key: 'applicationsSubmitted', label: 'Applications' },
  { key: 'taskAttempts', label: 'Task attempts' },
  { key: 'evaluationsCompleted', label: 'Evaluations done' },
  { key: 'qualifiedCandidates', label: 'Qualified' },
  { key: 'shortlistedCandidates', label: 'Shortlisted' }
];

export function HiringFunnel({ funnel }: { funnel: CompanyDashboardFunnel }) {
  const max = Math.max(1, ...ROWS.map((r) => Number(funnel[r.key]) || 0));
  return (
    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-[#1f2937]">Hiring funnel</h2>
      <p className="mt-1 text-sm text-[#6b7280]">Volume at each stage (live data).</p>
      <ul className="mt-4 space-y-3">
        {ROWS.map((r) => {
          const n = Number(funnel[r.key]) || 0;
          const pct = Math.round((n / max) * 100);
          return (
            <li key={r.key}>
              <div className="mb-1 flex justify-between text-sm">
                <span className="font-medium text-[#1f2937]">{r.label}</span>
                <span className="text-[#6b7280]">{n}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#f3f4f6]">
                <div
                  className="h-full rounded-full bg-[#84cc16] transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
