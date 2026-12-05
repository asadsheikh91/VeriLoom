import Link from 'next/link';
import { ROUTES } from '@veriloom/shared-config';
import { Logo } from '@/components/brand/Logo';

type AuthShellProps = {
  title: string;
  subtitle: string;
  footerText: string;
  footerLinkText: string;
  footerHref: string;
  children: React.ReactNode;
  /** Kept for call-site compatibility; the redesigned shell intentionally has no decoration. */
  decorations?: React.ReactNode;
};

export function AuthShell({ title, subtitle, footerText, footerLinkText, footerHref, children }: AuthShellProps) {
  return (
    <div className="w-full border border-line bg-paper-2 p-8 shadow-xl sm:p-10">
      <header>
        <Link href={ROUTES.home} aria-label="Veriloom home" className="inline-block">
          <Logo size="md" />
        </Link>
        <h1 className="mt-8 font-display text-[44px] leading-[0.98] tracking-tightest text-ink">{title}</h1>
        <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-ink-2">{subtitle}</p>
      </header>

      <div className="mt-8 flex justify-center border-t border-line pt-8">{children}</div>

      <p className="mt-8 text-center text-[12.5px] font-medium text-ink-3">
        {footerText}{' '}
        <Link href={footerHref} className="text-ink underline underline-offset-4 hover:text-moss">
          {footerLinkText}
        </Link>
      </p>
    </div>
  );
}
