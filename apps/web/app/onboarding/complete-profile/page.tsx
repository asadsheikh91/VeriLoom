'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ROUTES } from '@veriloom/shared-config';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/providers/AuthProvider';
import { resolvePostLoginRedirect } from '@/lib/auth-routing';

type CompleteProfilePayload = {
  fullName: string;
  role: 'INDIVIDUAL' | 'COMPANY';
  companyName?: string;
};

type CompleteProfileResponse = {
  resolvedRedirect: '/dashboard/individual' | '/dashboard/company' | '/dashboard/admin' | '/onboarding/complete-profile';
};

export default function CompleteProfilePage() {
  const router = useRouter();
  const { token, user, isLoading, refreshMe } = useAuth();

  /** Prefill from DB-synced username only — roles and profile completion are authoritative in our DB. */
  const defaultFullName = useMemo(() => user?.username?.trim() || '', [user?.username]);

  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<'INDIVIDUAL' | 'COMPANY'>('INDIVIDUAL');
  const [companyName, setCompanyName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!fullName && defaultFullName) {
      setFullName(defaultFullName);
    }
  }, [defaultFullName, fullName]);

  useEffect(() => {
    if (isLoading) return;
    if (!user) {
      router.replace(ROUTES.login);
    }
  }, [isLoading, user, router]);

  useEffect(() => {
    if (isLoading || !user) return;
    if (user.roleResolved && user.role) {
      const target = resolvePostLoginRedirect(user.role);
      console.info('[onboarding] already-complete redirect', { target, role: user.role });
      router.replace(target);
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          if (window.location.pathname === '/onboarding/complete-profile') {
            window.location.assign(target);
          }
        }, 500);
      }
    }
  }, [isLoading, user, router]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || isSubmitting) return;

    const trimmedName = fullName.trim();
    const trimmedCompany = companyName.trim();

    if (!trimmedName) {
      setError('Full name is required.');
      return;
    }
    if (role === 'COMPANY' && !trimmedCompany) {
      setError('Company name is required for company accounts.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccess(null);
    console.info('[onboarding] submit:start', {
      role,
      hasToken: Boolean(token),
      hasCompanyName: Boolean(trimmedCompany)
    });

    try {
      const payload: CompleteProfilePayload = {
        fullName: trimmedName,
        role,
        ...(role === 'COMPANY' ? { companyName: trimmedCompany } : {})
      };
      const response = await apiRequest<CompleteProfileResponse>('/api/auth/complete-profile', {
        method: 'POST',
        token,
        body: payload
      });
      const target = response.data.resolvedRedirect;
      console.info('[onboarding] submit:save-success', { target, role });
      if (!target || target === '/onboarding/complete-profile') {
        throw new Error('Invalid redirect target returned after onboarding completion');
      }
      setSuccess('Profile completed. Redirecting...');
      // Do not block redirect on token refresh; stale refresh can trap users on onboarding.
      void refreshMe();
      console.info('[onboarding] submit:navigate', { target });
      router.replace(target);
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          if (window.location.pathname === '/onboarding/complete-profile') {
            window.location.assign(target);
          }
        }, 700);
      }
    } catch (err) {
      console.error('[onboarding] submit:error', err);
      setSuccess(null);
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError('Could not complete onboarding. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <div
          className="h-10 w-10 animate-spin rounded-full border-2 border-brand border-t-transparent"
          role="status"
          aria-label="Loading onboarding"
        />
      </div>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-surface px-4 py-10">
      <section className="w-full max-w-xl rounded-shell border border-border bg-elevated p-8 shadow-card">
        <h1 className="text-2xl font-bold text-fg">Continue setting up your profile</h1>
        <p className="mt-2 text-sm text-fg-muted">
          Complete your profile before accessing your dashboard.
        </p>

        {error ? (
          <p className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
        ) : null}
        {success ? (
          <p className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            {success}
          </p>
        ) : null}

        <form className="mt-6 space-y-4" onSubmit={onSubmit}>
          <div>
            <label htmlFor="fullName" className="mb-1.5 block text-sm font-medium text-fg">
              Full name
            </label>
            <input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-fg outline-none ring-brand/20 focus:border-brand focus:ring-2"
              placeholder="Your full name"
            />
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-fg">Role</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setRole('INDIVIDUAL')}
                className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                  role === 'INDIVIDUAL'
                    ? 'border-brand bg-brand/10 text-fg'
                    : 'border-border bg-surface text-fg-muted hover:bg-muted-bg'
                }`}
              >
                Individual
              </button>
              <button
                type="button"
                onClick={() => setRole('COMPANY')}
                className={`rounded-xl border px-3 py-2 text-sm font-medium transition ${
                  role === 'COMPANY'
                    ? 'border-brand bg-brand/10 text-fg'
                    : 'border-border bg-surface text-fg-muted hover:bg-muted-bg'
                }`}
              >
                Company
              </button>
            </div>
          </fieldset>

          {role === 'COMPANY' ? (
            <div>
              <label htmlFor="companyName" className="mb-1.5 block text-sm font-medium text-fg">
                Company name
              </label>
              <input
                id="companyName"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-fg outline-none ring-brand/20 focus:border-brand focus:ring-2"
                placeholder="Your company name"
              />
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-brand px-5 py-3 text-sm font-semibold text-brand-fg shadow-brand transition hover:bg-brand-hover disabled:opacity-60"
          >
            {isSubmitting ? 'Saving profile...' : 'Complete profile'}
          </button>
        </form>
      </section>
    </main>
  );
}
