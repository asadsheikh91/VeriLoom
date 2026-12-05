'use client';

import { usePathname } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { Tag } from '@/components/ui/primitives';
import { DEMO_PERSONAS, switchPersona, type DemoPersonaId } from '@/lib/demo';

/** Replaces the Clerk sign-in / sign-up forms when DEMO_MODE is on. */
export function DemoPersonaPicker() {
  return (
    <div className="fixed inset-0 z-40 overflow-auto bg-paper">
      <div className="mx-auto flex min-h-full max-w-[920px] flex-col px-5 py-8 sm:px-8">
        <Logo halo="#F5F6F4" size="md" />

        <div className="my-auto py-14">
          <p className="eyebrow">Demo environment</p>
          <h1 className="heading-em mt-2 max-w-[18ch] font-display text-[clamp(2.4rem,5vw,3.6rem)] leading-[1.05] text-ink">
            Choose a role to <em>explore.</em>
          </h1>
          <p className="mt-4 max-w-md text-[16px] leading-relaxed text-ink-3">
            Seeded data, no account needed. You can switch roles at any time from the bar at the bottom right.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {DEMO_PERSONAS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => switchPersona(p.id)}
                className="group card flex flex-col items-start p-6 text-left transition duration-150 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lg"
              >
                <Tag tone={p.id === 'candidate' ? 'ok' : 'neutral'}>{p.role}</Tag>
                <span className="mt-5 font-display text-[22px] leading-tight text-ink">{p.name}</span>
                <span className="mt-2 text-[14px] leading-relaxed text-ink-3">{p.blurb}</span>
                <span className="mt-6 inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink">
                  Enter
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Floating role switcher shown on every page in demo mode. */
export function DemoSwitcher({ current }: { current: DemoPersonaId | null }) {
  const pathname = usePathname();
  // Never offer a role switch inside the proctored interview room.
  if (pathname?.startsWith('/stage2')) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 flex items-center gap-1 rounded-full border border-line bg-white p-1 shadow-lg">
      <span className="px-3 text-[12px] font-medium text-ink-4">Demo</span>
      {DEMO_PERSONAS.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => switchPersona(p.id)}
          className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
            p.id === current ? 'bg-ink text-white' : 'text-ink-3 hover:bg-paper-3 hover:text-ink'
          }`}
        >
          {p.role}
        </button>
      ))}
    </div>
  );
}
