import type { ReactNode } from 'react';

/** Auth shell (real Clerk sign-in/up only; demo mode uses the persona picker instead). Flat paper, no decoration. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-paper">
      <div className="mx-auto flex min-h-screen w-full max-w-[520px] flex-col justify-center px-4 py-10 sm:px-6">
        <main>{children}</main>
      </div>
    </div>
  );
}
