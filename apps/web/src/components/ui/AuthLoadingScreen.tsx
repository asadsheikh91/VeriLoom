'use client';

export function AuthLoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#f9fafb]">
      <span className="text-2xl font-bold tracking-tight text-[#84cc16]">
        Veriloom
      </span>
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#84cc16] border-t-transparent" />
      <p className="text-sm text-[#6b7280]">Signing you in…</p>
    </div>
  );
}
