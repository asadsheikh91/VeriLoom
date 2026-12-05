import type { ReactNode } from 'react';
import { ClerkProvider } from '@clerk/nextjs';
import { Hanken_Grotesk, Instrument_Serif, JetBrains_Mono } from 'next/font/google';
import { ROUTES } from '@veriloom/shared-config';
import '../styles/globals.css';
import { AuthProvider } from '@/providers/AuthProvider';
import { DEMO_MODE } from '@/lib/demo';

const signInUrl = process.env.NEXT_PUBLIC_CLERK_SIGN_IN_URL ?? ROUTES.login;
const signUpUrl = process.env.NEXT_PUBLIC_CLERK_SIGN_UP_URL ?? ROUTES.register;
const signInFallbackRedirectUrl =
  process.env.NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL ?? ROUTES.dashboard;
const signUpFallbackRedirectUrl =
  process.env.NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL ?? ROUTES.dashboard;

const fontSans = Hanken_Grotesk({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const fontDisplay = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
});

const fontMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata = {
  title: 'Veriloom — hire on proof, not claims',
  description:
    'Candidates ship real work against real APIs. An AI scores it against the company rubric, then interviews them about their own code.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fontSans.variable} ${fontDisplay.variable} ${fontMono.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans">
        {DEMO_MODE ? (
          // Demo mode: no Clerk. AuthProvider is the demo persona provider.
          <AuthProvider>{children}</AuthProvider>
        ) : (
          <ClerkProvider
            signInUrl={signInUrl}
            signUpUrl={signUpUrl}
            signInFallbackRedirectUrl={signInFallbackRedirectUrl}
            signUpFallbackRedirectUrl={signUpFallbackRedirectUrl}
          >
            <AuthProvider>{children}</AuthProvider>
          </ClerkProvider>
        )}
      </body>
    </html>
  );
}
