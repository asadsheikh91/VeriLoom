'use client';

import { useEffect } from 'react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[60vh] items-center justify-center bg-surface p-6">
      <div className="max-w-xl text-center">
        <h1 className="text-2xl font-bold tracking-tight text-fg">Something went wrong</h1>
        <p className="mt-2 text-sm text-fg-muted">
          We hit an unexpected error. Try again.
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-brand-fg shadow-brand transition hover:bg-brand-hover"
          >
            Try again
          </button>
        </div>
      </div>
    </main>
  );
}
