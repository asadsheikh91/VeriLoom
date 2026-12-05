import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** White rounded surface. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('card', className)}>{children}</div>;
}

/** A card whose children are rows separated by hairlines. Pass <li> rows. */
export function CardList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <ul className={cn('card divide-y divide-line overflow-hidden', className)}>{children}</ul>
  );
}

/** Page title: small muted label, bold sans headline (wrap highlighted words in <em>), optional lede + actions. */
export function PageHeader({
  eyebrow,
  title,
  lede,
  actions,
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  lede?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('flex flex-col gap-5 md:flex-row md:items-end md:justify-between', className)}>
      <div className="max-w-2xl">
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h1 className="heading-em mt-1.5 font-display text-[clamp(1.9rem,3.2vw,2.6rem)] leading-[1.08] text-ink">
          {title}
        </h1>
        {lede ? <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-ink-3">{lede}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-3">{actions}</div> : null}
    </header>
  );
}

export type Stat = { label: string; value: ReactNode; hint?: string };

/** A row of metric cards. */
export function StatStrip({ stats, className }: { stats: Stat[]; className?: string }) {
  return (
    <dl
      className={cn(
        'grid gap-4',
        stats.length === 2 && 'sm:grid-cols-2',
        stats.length === 3 && 'sm:grid-cols-3',
        stats.length === 4 && 'sm:grid-cols-2 lg:grid-cols-4',
        stats.length >= 5 && 'sm:grid-cols-2 lg:grid-cols-5',
        className,
      )}
    >
      {stats.map((s) => (
        <div key={s.label} className="card p-5">
          <dt className="text-[13px] font-medium text-ink-3">{s.label}</dt>
          <dd className="mt-2 font-display text-[34px] leading-none tabular-nums text-ink">{s.value}</dd>
          {s.hint ? <p className="mt-2 text-[12.5px] text-ink-4">{s.hint}</p> : null}
        </div>
      ))}
    </dl>
  );
}

/** Section heading with an optional right-aligned action. */
export function SectionHead({
  title,
  action,
  sub,
}: {
  index?: string;
  title: string;
  sub?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex items-end justify-between gap-4">
      <div>
        <h2 className="font-display text-[19px] leading-tight text-ink">{title}</h2>
        {sub ? <p className="mt-0.5 text-[13.5px] text-ink-3">{sub}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="card px-6 py-12 text-center">
      <p className="font-display text-[19px] text-ink">{title}</p>
      {body ? <p className="mx-auto mt-2 max-w-md text-[14.5px] text-ink-3">{body}</p> : null}
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  );
}

/** Rounded status chip. tone: ok | warn | info | neutral */
export function Tag({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'ok' | 'warn' | 'info' | 'neutral';
}) {
  const tones = {
    ok: 'bg-signal-wash text-moss ring-1 ring-inset ring-signal',
    warn: 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200',
    info: 'bg-ink/[0.06] text-ink-2',
    neutral: 'bg-paper-3 text-ink-3',
  } as const;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-[12px] font-medium',
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

/** Four-step progress for the evaluation pipeline: submitted → rubric → interview → final. */
export function Pipeline({ reached }: { reached: 0 | 1 | 2 | 3 | 4 }) {
  const labels = ['Submitted', 'Rubric', 'Interview', 'Final'];
  return (
    <ol className="flex items-center gap-1" aria-label="Evaluation progress">
      {labels.map((l, i) => (
        <li key={l} title={l} className={cn('h-1.5 w-8 rounded-full', i < reached ? 'bg-moss-2' : 'bg-paper-3')} />
      ))}
    </ol>
  );
}

/** Initials in a circle. */
export function Avatar({ name, className }: { name: string; className?: string }) {
  const parts = name.split(/[._\-\s]+/).filter(Boolean);
  const text = (parts.length >= 2 ? `${parts[0]![0]}${parts[1]![0]}` : (parts[0] ?? '?').slice(0, 2)).toUpperCase();
  return (
    <span
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-ink text-[12px] font-semibold text-white',
        className,
      )}
      aria-hidden
    >
      {text}
    </span>
  );
}

/** Thin score bar. */
export function Bar({ value, max, className }: { value: number; max: number; className?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-paper-3', className)} role="presentation">
      <div className="h-full rounded-full bg-moss-2" style={{ width: `${pct}%` }} />
    </div>
  );
}
