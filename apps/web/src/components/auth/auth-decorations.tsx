import { ListTodo, ShieldCheck, Sparkles } from 'lucide-react';

export function AuthDecorations() {
  return (
    <>
      <div
        className="pointer-events-none absolute -left-4 top-8 text-[#65a30d]/35 sm:-left-10"
        aria-hidden
      >
        <ShieldCheck className="h-10 w-10 sm:h-12 sm:w-12" strokeWidth={1.25} />
      </div>

      <div
        className="pointer-events-none absolute -right-2 top-24 text-[#4d7c0f]/30 sm:-right-6"
        aria-hidden
      >
        <ListTodo className="h-9 w-9 sm:h-11 sm:w-11" strokeWidth={1.25} />
      </div>

      <div
        className="pointer-events-none absolute bottom-32 -left-6 text-[#84cc16]/40 sm:-left-12"
        aria-hidden
      >
        <Sparkles className="h-8 w-8 sm:h-10 sm:w-10" strokeWidth={1.25} />
      </div>
    </>
  );
}