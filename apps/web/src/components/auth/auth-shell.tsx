import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { ROUTES } from '@skillproof/shared-config';
import { authColors } from '@/lib/auth-theme';

type AuthShellProps = {
  title: string;
  subtitle: string;
  footerText: string;
  footerLinkText: string;
  footerHref: string;
  children: React.ReactNode;
  decorations?: React.ReactNode;
};

export function AuthShell({
  title,
  subtitle,
  footerText,
  footerLinkText,
  footerHref,
  children,
  decorations,
}: AuthShellProps) {
  return (
    <div className="relative mx-auto w-full max-w-[520px]">
      {decorations}

      <div
        className="relative rounded-[28px] border border-black/[0.06] bg-white p-8 shadow-[0_20px_50px_rgba(0,0,0,0.10)] sm:p-10"
        style={{ color: authColors.text }}
      >
        <div
          className="pointer-events-none absolute right-6 top-20 h-14 w-20 rounded-xl border-2 border-dashed opacity-[0.12]"
          style={{ borderColor: authColors.primary }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute bottom-24 left-5 h-10 w-14 rounded-lg opacity-[0.08]"
          style={{ backgroundColor: authColors.primary }}
          aria-hidden
        />

        <header className="flex flex-col items-center text-center">
          <Link
            href={ROUTES.home}
            className="mb-6 flex flex-col items-center gap-2 transition-opacity hover:opacity-90"
          >
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl shadow-md"
              style={{ backgroundColor: authColors.primary, color: '#ffffff' }}
            >
              <ShieldCheck className="h-8 w-8" aria-hidden />
            </div>

            <span
              className="text-xl font-bold tracking-tight"
              style={{ color: authColors.text }}
            >
              SkillProof
            </span>
          </Link>

          <h1 className="text-2xl font-bold tracking-tight sm:text-[1.75rem]">
            {title}
          </h1>

          <p
            className="mt-2 max-w-sm text-[15px] leading-relaxed"
            style={{ color: authColors.subtext }}
          >
            {subtitle}
          </p>
        </header>

        <div className="mt-8 flex justify-center">{children}</div>

        <p className="mt-8 text-center text-sm" style={{ color: authColors.subtext }}>
          {footerText}{' '}
          <Link
            href={footerHref}
            className="font-semibold transition hover:underline"
            style={{ color: authColors.primary }}
          >
            {footerLinkText}
          </Link>
        </p>
      </div>
    </div>
  );
}