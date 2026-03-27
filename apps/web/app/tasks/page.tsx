import Link from 'next/link';
import { ROUTES } from '@skillproof/shared-config';
import { TaskList } from '@/features/tasks/components/TaskList';

export default function TasksPage() {
  return (
    <div className="min-h-screen bg-surface">
      <header className="border-b border-border bg-elevated/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link
            href={ROUTES.home}
            className="text-sm font-semibold text-brand-hover transition hover:text-brand"
          >
            ← SkillProof
          </Link>
          <div className="flex gap-4 text-sm font-medium">
            <Link href={ROUTES.login} className="text-fg-muted transition hover:text-fg">
              Sign in
            </Link>
            <Link
              href={ROUTES.register}
              className="rounded-full bg-brand px-4 py-2 text-brand-fg shadow-brand transition hover:bg-brand-hover"
            >
              Sign up
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight text-fg">Tasks</h1>
        <p className="mt-2 text-fg-muted">Browse available challenges.</p>
        <div className="mt-8">
          <TaskList />
        </div>
      </main>
    </div>
  );
}
