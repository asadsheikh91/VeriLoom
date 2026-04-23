'use client';

import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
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

  const [isFetching, setIsFetching] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Locked display-only field
  const [fullName, setFullName] = useState('');

  // Editable fields
  const [headline, setHeadline] = useState('');
  const [bio, setBio] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');

  useEffect(() => {
    if (!token) return;
    setIsFetching(true);
    setFetchError(null);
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
        setFetchError(err instanceof ApiClientError ? err.message : 'Failed to load profile');
      })
      .finally(() => setIsFetching(false));
  }, [token]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || isSaving) return;

    setIsSaving(true);
    setSaveError(null);
    setSaved(false);

    try {
      await apiRequest<IndividualProfile>('/api/profiles/individual/me', {
        method: 'PATCH',
        token,
        body: {
          headline: headline.trim() || undefined,
          bio: bio.trim() || undefined,
          githubUrl: githubUrl.trim() || undefined,
          portfolioUrl: portfolioUrl.trim() || undefined,
          linkedinUrl: linkedinUrl.trim() || undefined
        }
      });
      setSaved(true);
      // Clear the success badge after 3 s
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setSaveError(err instanceof ApiClientError ? err.message : 'Failed to save profile');
    } finally {
      setIsSaving(false);
    }
  };

  if (isFetching) {
    return (
      <RoleGuard allowedRoles={['INDIVIDUAL']}>
        <div className="flex items-center gap-2 text-sm text-fg-muted">
          <span
            className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-brand border-t-transparent"
            aria-hidden
          />
          Loading profile…
        </div>
      </RoleGuard>
    );
  }

  return (
    <RoleGuard allowedRoles={['INDIVIDUAL']}>
      <div className="mx-auto w-full max-w-xl">
        <h1 className="text-2xl font-bold text-fg">Profile</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Keep your profile up to date. Your full name is locked after onboarding.
        </p>

        {fetchError && (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {fetchError}
          </p>
        )}

        <form onSubmit={(e) => void saveProfile(e)} className="mt-6 space-y-5">
          {/* Locked: Full name */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-fg">
              Full name
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-border bg-muted-bg px-3 py-2.5 text-sm text-fg-muted">
              <Lock className="h-3.5 w-3.5 shrink-0 text-fg-muted/60" aria-hidden />
              <span>{fullName || '—'}</span>
            </div>
            <p className="mt-1 text-xs text-fg-muted/70">
              Locked after onboarding to prevent identity changes.
            </p>
          </div>

          {/* Editable: Headline */}
          <div>
            <label htmlFor="headline" className="mb-1.5 block text-sm font-medium text-fg">
              Headline
            </label>
            <input
              id="headline"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              maxLength={500}
              placeholder="e.g. Full-stack developer · Open to work"
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-fg outline-none ring-brand/20 focus:border-brand focus:ring-2"
            />
          </div>

          {/* Editable: Bio */}
          <div>
            <label htmlFor="bio" className="mb-1.5 block text-sm font-medium text-fg">
              Bio
            </label>
            <textarea
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={4}
              maxLength={5000}
              placeholder="A short description about yourself…"
              className="w-full resize-y rounded-xl border border-border bg-surface px-3 py-2 text-sm text-fg outline-none ring-brand/20 focus:border-brand focus:ring-2"
            />
          </div>

          {/* Editable: GitHub */}
          <div>
            <label htmlFor="githubUrl" className="mb-1.5 block text-sm font-medium text-fg">
              GitHub URL
            </label>
            <input
              id="githubUrl"
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              maxLength={2000}
              placeholder="https://github.com/yourusername"
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-fg outline-none ring-brand/20 focus:border-brand focus:ring-2"
            />
          </div>

          {/* Editable: Portfolio */}
          <div>
            <label htmlFor="portfolioUrl" className="mb-1.5 block text-sm font-medium text-fg">
              Portfolio URL
            </label>
            <input
              id="portfolioUrl"
              type="url"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              maxLength={2000}
              placeholder="https://yourportfolio.com"
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-fg outline-none ring-brand/20 focus:border-brand focus:ring-2"
            />
          </div>

          {/* Editable: LinkedIn */}
          <div>
            <label htmlFor="linkedinUrl" className="mb-1.5 block text-sm font-medium text-fg">
              LinkedIn URL
            </label>
            <input
              id="linkedinUrl"
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              maxLength={2000}
              placeholder="https://linkedin.com/in/yourprofile"
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-fg outline-none ring-brand/20 focus:border-brand focus:ring-2"
            />
          </div>

          {saveError && (
            <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {saveError}
            </p>
          )}

          {saved && (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              Changes saved.
            </p>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="rounded-full bg-brand px-6 py-2.5 text-sm font-semibold text-brand-fg shadow-brand transition hover:bg-brand-hover disabled:opacity-60"
          >
            {isSaving ? 'Saving…' : 'Save changes'}
          </button>
        </form>
      </div>
    </RoleGuard>
  );
}
