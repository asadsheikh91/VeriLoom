import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
}

export function Button({ children, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      style={{
        padding: '0.5rem 1rem',
        borderRadius: 4,
        border: '1px solid #111',
        backgroundColor: '#111',
        color: '#fff',
        cursor: 'pointer'
      }}
    >
      {children}
    </button>
  );
}

