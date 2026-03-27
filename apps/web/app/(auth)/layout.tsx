import type { ReactNode } from 'react';
import { Inter } from 'next/font/google';

const inter = Inter({
  subsets: ['latin'],
  display: 'swap',
});

/** Auth shell: lime gradient, grid, blur — matches SkillProof auth JSON theme */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={`${inter.className} relative min-h-screen overflow-hidden bg-[#bef264]`}
    >
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#d9f99d] via-[#bef264] to-[#a3e635]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -left-32 top-20 h-72 w-72 rounded-full bg-[#ecfccb]/80 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-24 bottom-32 h-80 w-80 rounded-full bg-[#d9f99d]/70 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[min(100vw,520px)] w-[min(100vw,520px)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/25 blur-[80px]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage: `radial-gradient(#a3a3a3 1px, transparent 1px)`,
          backgroundSize: '20px 20px',
        }}
        aria-hidden
      />

      <div className="relative z-[1] flex min-h-screen flex-col items-center justify-center px-4 py-10 sm:px-6 sm:py-14">
        <main className="w-full max-w-[560px]">{children}</main>
      </div>
    </div>
  );
}
