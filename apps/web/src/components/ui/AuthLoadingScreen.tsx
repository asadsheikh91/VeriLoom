'use client';

export function AuthLoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-paper-2">
      <span className="text-2xl font-bold tracking-tight text-moss-2">
        Veriloom
      </span>
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-line border-t-transparent" />
      <p className="text-sm text-ink-3">Signing you in…</p>
    </div>
  );
}
