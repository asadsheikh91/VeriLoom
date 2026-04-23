'use client';

const pulse = 'animate-pulse rounded-[24px] bg-[#f3f4f6]';

export function IndividualDashboardSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-6">
      {/* Header */}
      <div className={`${pulse} h-28`} />
      {/* Stats row — 3 cards */}
      <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className={`${pulse} h-28`} />
        ))}
      </div>
      {/* Main content */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="space-y-6 xl:col-span-8">
          <div className={`${pulse} h-72`} />
          <div className={`${pulse} h-64`} />
        </div>
        <div className="space-y-6 xl:col-span-4">
          <div className={`${pulse} h-56`} />
          <div className={`${pulse} h-56`} />
          <div className={`${pulse} h-56`} />
        </div>
      </div>
    </div>
  );
}
