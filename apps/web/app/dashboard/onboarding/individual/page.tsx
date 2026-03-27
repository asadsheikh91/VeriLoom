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
  fullName: z.string().min(1).max(500),
  headline: optionalString(500),
  bio: optionalString(5000),
  githubUrl: optionalString(2000),
  portfolioUrl: optionalString(2000),
  linkedinUrl: optionalString(2000)
});

export default function IndividualOnboardingPage() {
  const router = useRouter();
  const { token } = useAuth();

  const [fullName, setFullName] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const payload = useMemo(
    () => ({
      fullName,
      headline: headline ? headline : undefined,
      bio: bio ? bio : undefined,
      githubUrl: githubUrl ? githubUrl : undefined,
      portfolioUrl: portfolioUrl ? portfolioUrl : undefined,
      linkedinUrl: linkedinUrl ? linkedinUrl : undefined
    }),
    [bio, fullName, githubUrl, headline, linkedinUrl, portfolioUrl]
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
      await apiRequest<unknown>('/api/profiles/individual', { method: 'POST', token, body: parsed.data });
      router.replace('/dashboard/individual');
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
    <RoleGuard allowedRoles={['INDIVIDUAL']}>
      <div>
        <h1 className="text-2xl font-semibold">Complete your profile</h1>
        <p className="text-sm text-fg-muted mt-2">
          This helps companies evaluate your work more accurately.
        </p>

        <form onSubmit={onSubmit} className="mt-6 max-w-xl space-y-4">
          <div>
            <label className="block text-sm font-medium" htmlFor="fullName">
              Full name
            </label>
            <input
              className="mt-1 w-full border rounded px-3 py-2"
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="headline">
              Headline
            </label>
            <input
              className="mt-1 w-full border rounded px-3 py-2"
              id="headline"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="bio">
              Bio
            </label>
            <textarea
              className="mt-1 w-full border rounded px-3 py-2"
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="githubUrl">
              GitHub URL
            </label>
            <input
              className="mt-1 w-full border rounded px-3 py-2"
              id="githubUrl"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="portfolioUrl">
              Portfolio URL
            </label>
            <input
              className="mt-1 w-full border rounded px-3 py-2"
              id="portfolioUrl"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium" htmlFor="linkedinUrl">
              LinkedIn URL
            </label>
            <input
              className="mt-1 w-full border rounded px-3 py-2"
              id="linkedinUrl"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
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

