'use client';

import type { EngagementChartPoint } from '@/types/company-dashboard';

export function EngagementChart({
  series,
  overallPassRate
}: {
  series: EngagementChartPoint[];
  overallPassRate: number | null;
}) {
  const max = Math.max(
    1,
    ...series.flatMap((p) => [p.attempts, p.applications])
  );
  return (
    <section className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1f2937]">Engagement (30 days)</h2>
          <p className="mt-1 text-sm text-[#6b7280]">Applications vs task attempts by day.</p>
        </div>
        {overallPassRate !== null ? (
          <div className="rounded-xl border border-[#d9f99d] bg-[#f7fee7] px-3 py-2 text-sm">
            <span className="font-semibold text-[#365314]">Pass rate </span>
            <span className="text-[#1f2937]">{overallPassRate}%</span>
          </div>
        ) : null}
      </div>
      <div className="mt-6 flex h-40 items-end gap-1 overflow-x-auto pb-2">
        {series.map((p) => {
          const ah = Math.round((p.attempts / max) * 100);
          const ap = Math.round((p.applications / max) * 100);
          return (
            <div key={p.date} className="flex min-w-[10px] flex-1 flex-col items-center gap-1">
              <div className="flex w-full flex-1 items-end justify-center gap-0.5">
                <div
                  className="w-1/2 rounded-t bg-[#93c5fd]"
                  style={{ height: `${Math.max(4, ap)}%` }}
                  title={`Applications ${p.applications}`}
                />
                <div
                  className="w-1/2 rounded-t bg-[#84cc16]"
                  style={{ height: `${Math.max(4, ah)}%` }}
                  title={`Attempts ${p.attempts}`}
                />
              </div>
              <span className="text-[9px] text-[#9ca3af]">{p.date.slice(5)}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-4 text-xs text-[#6b7280]">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-[#93c5fd]" /> Applications
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm bg-[#84cc16]" /> Task attempts
        </span>
      </div>
    </section>
  );
}
