import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  variant?: 'primary' | 'secondary';
}

export function Button({
  children,
  className,
  variant = 'primary',
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold transition disabled:pointer-events-none disabled:opacity-60',
        variant === 'primary' &&
          'bg-brand text-brand-fg shadow-sm hover:bg-brand-hover',
        variant === 'secondary' &&
          'border border-border bg-elevated text-fg hover:border-brand/40',
        className,
      )}
    >
      {children}
    </button>
  );
}
