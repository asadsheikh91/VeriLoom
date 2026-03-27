import Link from 'next/link';
import { ROUTES } from '@skillproof/shared-config';

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] items-center justify-center bg-surface p-6">
      <div className="max-w-xl text-center">
        <h1 className="text-2xl font-bold tracking-tight text-fg">Page not found</h1>
        <p className="mt-2 text-sm text-fg-muted">
          The page you requested doesn&apos;t exist.
        </p>
        <div className="mt-6">
          <Link
            href={ROUTES.home}
            className="inline-flex items-center justify-center rounded-full bg-brand px-5 py-2.5 text-sm font-semibold text-brand-fg shadow-brand transition hover:bg-brand-hover"
          >
            Go home
          </Link>
        </div>
      </div>
    </main>
  );
}
