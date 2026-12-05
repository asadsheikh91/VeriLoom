import { cn } from '@/lib/cn';

type Tone = 'light' | 'dark' | 'signal';

/**
 * The Veriloom mark: a "V" whose arms are threads, woven through a horizontal weft.
 * The left arm passes under the weft, the weft passes under the right arm — one over/under crossing,
 * i.e. a thread that has been *verified* by the one crossing it.
 *
 * tone="light"  → for paper backgrounds   (ink arms, deep-lime weft)
 * tone="dark"   → for ink backgrounds     (paper arms, signal weft)
 * tone="signal" → for signal-lime bands   (ink arms, ink weft)
 */
const PALETTE: Record<Tone, { arm: string; weft: string; halo: string }> = {
  light: { arm: '#12150D', weft: '#7FB413', halo: '#FFFFFF' },
  dark: { arm: '#F3F5E8', weft: '#C6F135', halo: '#12150D' },
  signal: { arm: '#12150D', weft: '#12150D', halo: '#C6F135' },
};

export function LogoMark({
  className,
  tone = 'light',
  halo,
}: {
  className?: string;
  tone?: Tone;
  /** Override the gap colour when the mark sits on a custom background. */
  halo?: string;
}) {
  const c = PALETTE[tone];
  const gap = halo ?? c.halo;
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={cn('h-7 w-7 shrink-0', className)}
      aria-hidden
      focusable="false"
    >
      {/* the V, drawn as one continuous thread so the vertex is clean */}
      <path d="M6 5 L16 27 L26 5" stroke={c.arm} strokeWidth="4.2" strokeLinejoin="round" />
      {/* weft passes OVER the left arm: cut a gap, then lay the weft */}
      <path d="M6.5 15 H14.5" stroke={gap} strokeWidth="7" />
      <path d="M2.5 15 H29.5" stroke={c.weft} strokeWidth="3" strokeLinecap="round" />
      {/* right arm passes OVER the weft: cut a gap in the weft, then re-lay a short stretch of the arm */}
      <path d="M23.3 11 L19.6 19" stroke={gap} strokeWidth="8.2" />
      <path d="M24.2 9 L18.7 21" stroke={c.arm} strokeWidth="4.2" />
    </svg>
  );
}

export function Logo({
  tone = 'light',
  halo,
  className,
  size = 'md',
}: {
  tone?: Tone;
  halo?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const text = tone === 'dark' ? 'text-paper' : 'text-ink';
  const dims = {
    sm: { mark: 'h-6 w-6', word: 'text-[21px]' },
    md: { mark: 'h-7 w-7', word: 'text-[25px]' },
    lg: { mark: 'h-9 w-9', word: 'text-[34px]' },
  }[size];

  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <LogoMark tone={tone} halo={halo} className={dims.mark} />
      <span className={cn('font-logo leading-none tracking-tight', dims.word, text)}>
        Veri<em className="italic">loom</em>
      </span>
    </span>
  );
}
