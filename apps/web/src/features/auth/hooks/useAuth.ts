import { ROUTES } from '@skillproof/shared-config';

const getApiBaseUrl = () => process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:4000';

interface LoginPayload {
  email: string;
  password: string;
}

interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: 'INDIVIDUAL' | 'COMPANY';
}

export async function login(payload: LoginPayload) {
  const res = await fetch(`${getApiBaseUrl()}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    throw new Error('Failed to login');
  }

  // TODO: handle tokens and navigation
}

export async function register(payload: RegisterPayload) {
  const res = await fetch(`${getApiBaseUrl()}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    throw new Error('Failed to register');
  }

  // TODO: handle navigation to dashboard or login
}

export const authRoutes = ROUTES;

