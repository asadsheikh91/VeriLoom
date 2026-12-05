import Link from 'next/link';
import { ROUTES } from '@veriloom/shared-config';
import { ArrowRight, Check } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { Avatar, Bar, Tag } from '@/components/ui/primitives';
import { DEMO_MODE } from '@/lib/demo';

const API_NAMES = [
  'Open-Meteo',
  'PokéAPI',
  'REST Countries',
  'Frankfurter',
  'Open Library',
  'Nager.Date',
  'Hacker News',
  'SpaceX',
  'Open Trivia',
  'CoinGecko',
];

const STEPS = [
  {
    title: 'Pick a challenge',
    body: 'Real, free public APIs: weather, currency, books, launches. Each brief lists the edge cases that will be probed.',
  },
  {
    title: 'Ship it',
    body: 'Submit a repository and a short write-up of your decisions and trade-offs before the deadline.',
  },
  {
    title: 'Get scored',
    body: "The company's 100-mark rubric is applied question by question, with a written reason for every mark.",
  },
  {
    title: 'Defend it',
    body: 'A short, timed, proctored interview asks about choices in your own submission. Every flag is logged.',
  },
];

const ROWS = [
  { name: 'Marcus Lee', s1: 41.5, s2: 38.5, flags: 0, final: '80.0' },
  { name: 'Priya Nair', s1: 32.5, s2: 19.5, flags: 2, final: '52.0' },
];

/** Static preview of the real "ranked evaluations" screen, so the page shows the product, not a mock-up of one. */
function ProductPreview() {
  return (
    <div className="mx-auto w-full max-w-[1000px] overflow-hidden rounded-2xl border border-line bg-white text-left shadow-2xl">
      <div className="flex items-center gap-2 border-b border-line bg-paper px-4 py-3">
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="ml-3 rounded-md bg-white px-3 py-1 text-[12px] text-ink-3 ring-1 ring-line">
          Hiring · Build a 5-day weather dashboard · Evaluations
        </span>
      </div>

      <div className="p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-ink-3">Candidate evaluations</p>
            <h3 className="font-display text-[26px] leading-tight text-ink">The shortlist, ranked</h3>
          </div>
          <Tag tone="ok">2 verified</Tag>
        </div>

        <div className="mt-6 overflow-hidden rounded-xl border border-line">
          <div className="hidden grid-cols-[2.5fr_1fr_1fr_1fr_0.8fr] gap-4 border-b border-line bg-paper px-5 py-2.5 text-[12.5px] font-medium text-ink-3 sm:grid">
            <span>Candidate</span>
            <span>Rubric</span>
            <span>Interview</span>
            <span>Integrity</span>
            <span className="text-right">Final</span>
          </div>
          {ROWS.map((r) => (
            <div
              key={r.name}
              className="grid grid-cols-2 items-center gap-x-4 gap-y-3 border-b border-line px-5 py-4 last:border-0 sm:grid-cols-[2.5fr_1fr_1fr_1fr_0.8fr]"
            >
              <div className="flex items-center gap-3">
                <Avatar name={r.name} />
                <span className="text-[15px] font-semibold text-ink">{r.name}</span>
              </div>
              <div>
                <p className="text-[13px] tabular-nums text-ink-2">{r.s1} / 50</p>
                <Bar value={r.s1} max={50} className="mt-1.5" />
              </div>
              <div>
                <p className="text-[13px] tabular-nums text-ink-2">{r.s2} / 50</p>
                <Bar value={r.s2} max={50} className="mt-1.5" />
              </div>
              <div>{r.flags ? <Tag tone="warn">{r.flags} flags</Tag> : <Tag tone="ok">Clean</Tag>}</div>
              <p className="text-right font-display text-[28px] leading-none tabular-nums text-ink">{r.final}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[12px] text-ink-4">Sample data from the seeded demo.</p>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const cta = DEMO_MODE ? 'Open the live demo' : 'Get started';

  return (
    <div className="bg-paper text-ink antialiased">
      {/* ───────── Nav ───────── */}
      <header className="sticky top-0 z-30 border-b border-line/70 bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1120px] items-center justify-between px-5 sm:px-8">
          <Link href="/" aria-label="Veriloom home">
            <Logo halo="#F5F6F4" size="md" />
          </Link>
          <nav className="hidden items-center gap-8 text-[14px] font-medium text-ink-3 md:flex">
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#evidence" className="hover:text-ink">The product</a>
            <a href="#who" className="hover:text-ink">Who it&apos;s for</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href={ROUTES.login} className="hidden px-3 py-2 text-[14px] font-medium text-ink-3 hover:text-ink sm:block">
              Sign in
            </Link>
            <Link href={ROUTES.register} className="btn-ink">
              {cta}
            </Link>
          </div>
        </div>
      </header>

      {/* ───────── Hero ───────── */}
      <section className="mx-auto max-w-[1120px] px-5 pb-20 pt-16 text-center sm:px-8 sm:pt-24">
        <p className="mx-auto inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1.5 text-[13px] font-medium text-ink-2 shadow-sm">
          <span className="h-2 w-2 rounded-full bg-signal ring-2 ring-moss-2/25" aria-hidden />
          Challenges built on 1,300+ free public APIs
        </p>

        <h1 className="heading-em mx-auto mt-7 max-w-[15ch] font-display text-[clamp(2.9rem,7vw,5.6rem)] leading-[1.02] text-ink">
          Hire on <em>proof</em>, not claims.
        </h1>

        <p className="mx-auto mt-6 max-w-[40rem] text-[18px] leading-[1.6] text-ink-3">
          Candidates ship real work against real APIs. An AI scores it against your rubric, then interviews them
          about their own code. You get a ranked shortlist with the evidence attached.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <Link href={ROUTES.register} className="btn-primary !px-6 !py-3 !text-[15px]">
            {cta}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <a href="#how" className="btn-ghost !px-6 !py-3 !text-[15px]">
            See how it works
          </a>
        </div>
        <p className="mt-4 text-[13px] text-ink-4">{DEMO_MODE ? 'No account needed. Seeded data.' : 'Free to start.'}</p>

        <div className="mt-16 sm:mt-20">
          <ProductPreview />
        </div>
      </section>

      {/* ───────── APIs ───────── */}
      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-[1120px] px-5 py-10 text-center sm:px-8">
          <p className="text-[13px] font-medium text-ink-3">Every challenge uses a real, keyless API</p>
          <ul className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {API_NAMES.map((a) => (
              <li key={a} className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-[13.5px] font-medium text-ink-2">
                {a}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ───────── How it works ───────── */}
      <section id="how" className="mx-auto max-w-[1120px] px-5 py-24 sm:px-8">
        <div className="max-w-xl">
          <p className="eyebrow">How it works</p>
          <h2 className="heading-em mt-2 font-display text-[clamp(2rem,4vw,3rem)] leading-[1.08]">
            From brief to verified score in <em>four steps.</em>
          </h2>
        </div>
        <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <li key={s.title} className="card p-6">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-signal text-[14px] font-semibold text-ink">
                {i + 1}
              </span>
              <h3 className="mt-5 font-display text-[19px] leading-tight">{s.title}</h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-ink-3">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ───────── Evidence ───────── */}
      <section id="evidence" className="mx-auto max-w-[1120px] px-5 pb-24 sm:px-8">
        <div className="panel-ink grid gap-10 p-8 sm:p-12 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-[13px] font-medium text-signal">What the company sees</p>
            <h2 className="mt-2 font-display text-[clamp(2rem,3.6vw,2.8rem)] leading-[1.08] text-white">
              A shortlist you can defend in the debrief.
            </h2>
            <p className="mt-5 max-w-md text-[16px] leading-relaxed text-white/65">
              Every score links back to the answer that earned it. Integrity signals sit beside the number, so a
              high score from a distracted session is visible at a glance.
            </p>
          </div>
          <ul className="space-y-3">
            {[
              'Per-question marks with a written reason',
              "The candidate's own answers, side by side with the evaluator's notes",
              'Tab switches, paste attempts and focus loss, logged and timestamped',
              'One combined score, half rubric and half interview',
            ].map((t) => (
              <li key={t} className="flex items-start gap-3 text-[15px] text-white/85">
                <Check className="mt-0.5 h-[18px] w-[18px] shrink-0 text-signal" aria-hidden />
                {t}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ───────── Who ───────── */}
      <section id="who" className="mx-auto max-w-[1120px] px-5 pb-24 sm:px-8">
        <div className="grid gap-4 md:grid-cols-2">
          {[
            {
              label: 'For candidates',
              title: 'Let your work speak.',
              points: [
                'Build with the same public APIs real teams use',
                'A written reason for every mark you receive',
                'A verified score you can show a recruiter',
              ],
            },
            {
              label: 'For companies',
              title: 'Rank by evidence.',
              points: [
                'Define the rubric once, get consistent scoring',
                'Compare everyone on the same practical brief',
                'See integrity signals next to every score',
              ],
            },
          ].map((c) => (
            <div key={c.label} className="card p-8">
              <p className="text-[13px] font-medium text-moss">{c.label}</p>
              <h3 className="mt-2 font-display text-[28px] leading-tight">{c.title}</h3>
              <ul className="mt-6 space-y-3">
                {c.points.map((p) => (
                  <li key={p} className="flex items-start gap-3 text-[15px] text-ink-2">
                    <Check className="mt-0.5 h-[18px] w-[18px] shrink-0 text-moss-2" aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* ───────── CTA + footer ───────── */}
      <section className="mx-auto max-w-[1120px] px-5 pb-20 sm:px-8">
        <div className="card flex flex-col items-start justify-between gap-6 p-8 sm:flex-row sm:items-center sm:p-12">
          <h2 className="heading-em font-display text-[clamp(1.9rem,3.6vw,2.8rem)] leading-[1.08]">
            Ready to see <em>the work?</em>
          </h2>
          <Link href={ROUTES.register} className="btn-primary !px-6 !py-3 !text-[15px]">
            {cta}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>

      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-[1120px] flex-col gap-3 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Logo size="sm" />
          <p className="text-[13px] text-ink-4">Challenges built on the public-apis catalog · MIT licensed</p>
        </div>
      </footer>
    </div>
  );
}
