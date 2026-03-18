'use client';

import { AuthForm } from '@/src/features/auth/components/AuthForm';

export default function RegisterPage() {
  return (
    <main style={{ padding: '2rem' }}>
      <h1>Register</h1>
      <AuthForm mode="register" />
    </main>
  );
}

