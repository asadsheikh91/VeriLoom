'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type IndividualProfile = {
  id: string;
  fullName: string;
  headline: string | null;
  bio: string | null;
  githubUrl: string | null;
  portfolioUrl: string | null;
  linkedinUrl: string | null;
};

export default function IndividualProfileDashboard() {
  const { token } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setError(null);
    void apiRequest<IndividualProfile>('/api/profiles/individual/me', { token })
      .then((body) => {
        setFullName(body.data.fullName ?? '');
        setHeadline(body.data.headline ?? '');
        setBio(body.data.bio ?? '');
        setGithubUrl(body.data.githubUrl ?? '');
        setPortfolioUrl(body.data.portfolioUrl ?? '');
        setLinkedinUrl(body.data.linkedinUrl ?? '');
      })
      .catch((err) => {
        const e = err as Error;
        setError(e.message || 'Failed to load profile');
      })
      .finally(() => setLoading(false));
  }, [token]);

  const saveProfile = async () => {
    if (!token) return;
    setError(null);
    const payload = {
      fullName: fullName.trim(),
      headline: headline.trim() ? headline.trim() : undefined,
      bio: bio.trim() ? bio.trim() : undefined,
      githubUrl: githubUrl.trim() ? githubUrl.trim() : undefined,
      portfolioUrl: portfolioUrl.trim() ? portfolioUrl.trim() : undefined,
      linkedinUrl: linkedinUrl.trim() ? linkedinUrl.trim() : undefined
    };

    setLoading(true);
    try {
      await apiRequest<IndividualProfile>('/api/profiles/individual/me', {
        method: 'PATCH',
        token,
        body: payload
      });
    } catch (err) {
      const e = err as Error;
      setError(e.message || 'Failed to save profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['INDIVIDUAL']}>
      <div>
        <h1 className="text-2xl font-semibold">Profile</h1>
        <p className="text-sm text-fg-muted mt-2">Keep your profile up to date.</p>

        {loading && <p className="mt-4">Loading...</p>}
        {error && <p className="mt-4 text-red-600">{error}</p>}

        {!loading && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void saveProfile();
            }}
            className="mt-6 max-w-xl space-y-4"
          >
            <div>
              <label className="block text-sm font-medium" htmlFor="fullName">
                Full name
              </label>
              <input
                id="fullName"
                className="mt-1 w-full border rounded px-3 py-2"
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
                id="headline"
                className="mt-1 w-full border rounded px-3 py-2"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="bio">
                Bio
              </label>
              <textarea
                id="bio"
                className="mt-1 w-full border rounded px-3 py-2 min-h-[120px]"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="githubUrl">
                GitHub URL
              </label>
              <input
                id="githubUrl"
                className="mt-1 w-full border rounded px-3 py-2"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="portfolioUrl">
                Portfolio URL
              </label>
              <input
                id="portfolioUrl"
                className="mt-1 w-full border rounded px-3 py-2"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="linkedinUrl">
                LinkedIn URL
              </label>
              <input
                id="linkedinUrl"
                className="mt-1 w-full border rounded px-3 py-2"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
              />
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                className="rounded px-4 py-2 bg-brand text-brand-fg"
              >
                Save
              </button>
            </div>
          </form>
        )}
      </div>
    </RoleGuard>
  );
}

