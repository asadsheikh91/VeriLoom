'use client';

const pulse = 'animate-pulse rounded-2xl bg-[#f3f4f6]';

export function CompanyDashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6">
      {/* Header */}
      <div className={`${pulse} h-36`} />
      {/* KPI row — 6 cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className={`${pulse} h-24`} />
        ))}
      </div>
      {/* Main content */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-7">
          <div className={`${pulse} h-64`} />
          <div className={`${pulse} h-48`} />
          <div className={`${pulse} h-64`} />
        </div>
        <div className="space-y-6 xl:col-span-5">
          <div className={`${pulse} h-96`} />
        </div>
      </div>
    </div>
  );
}
