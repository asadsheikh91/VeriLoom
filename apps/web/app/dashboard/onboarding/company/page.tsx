'use client';

import type { FormEvent } from 'react';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { z } from 'zod';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { useAuth } from '@/providers/AuthProvider';

const optionalString = (max: number) => z.string().max(max).optional();

const schema = z.object({
  companyName: z.string().min(1).max(500),
  website: optionalString(2000),
  industry: optionalString(200),
  description: optionalString(5000)
});

export default function CompanyOnboardingPage() {
  const router = useRouter();
  const { token } = useAuth();

  const [companyName, setCompanyName] = useState('');
  const [website, setWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [description, setDescription] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const payload = useMemo(
    () => ({
      companyName,
      website: website ? website : undefined,
      industry: industry ? industry : undefined,
      description: description ? description : undefined
    }),
    [companyName, description, industry, website]
  );

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Invalid input');
      return;
    }
    if (!token) return;

    setLoading(true);
    try {
      await apiRequest<unknown>('/api/profiles/company', { method: 'POST', token, body: parsed.data });
      router.replace('/dashboard/company');
    } catch (err) {
      const maybeErr = err as ApiClientError;
      setError(
        maybeErr?.code ? `${maybeErr.code}: ${maybeErr.message}` : maybeErr?.message ?? 'Request failed'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['COMPANY']}>
      <div>
        <h1 className="text-2xl font-semibold">Complete your company profile</h1>
        <p className="text-sm text-fg-muted mt-2">This improves candidate matching.</p>

        <form onSubmit={onSubmit} className="mt-6 max-w-xl space-y-4">
          <div>
            <label className="block text-sm font-medium" htmlFor="companyName">
              Company name
            </label>
            <input
              className="mt-1 w-full border rounded px-3 py-2"
              id="companyName"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="website">
              Website
            </label>
            <input
              className="mt-1 w-full border rounded px-3 py-2"
              id="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="industry">
              Industry
            </label>
            <input
              className="mt-1 w-full border rounded px-3 py-2"
              id="industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="description">
              Description
            </label>
            <textarea
              className="mt-1 w-full border rounded px-3 py-2"
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button type="submit" disabled={loading} className="rounded px-4 py-2 bg-brand text-brand-fg">
            {loading ? 'Saving...' : 'Save profile'}
          </button>
        </form>
      </div>
    </RoleGuard>
  );
}

