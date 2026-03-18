'use client';

import { AuthForm } from '@/src/features/auth/components/AuthForm';

export default function LoginPage() {
  return (
    <main style={{ padding: '2rem' }}>
      <h1>Login</h1>
      <AuthForm mode="login" />
    </main>
  );
}

