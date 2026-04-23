'use client';

import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { apiRequest, ApiClientError } from '@/lib/api-client';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type CompanyProfile = {
  id: string;
  companyName: string;
  website: string | null;
  industry: string | null;
  description: string | null;
};

export default function CompanyProfileDashboard() {
  const { token } = useAuth();

  const [isFetching, setIsFetching] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Locked display-only field
  const [companyName, setCompanyName] = useState('');

  // Editable fields
  const [website, setWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (!token) return;
    setIsFetching(true);
    setFetchError(null);
    void apiRequest<CompanyProfile>('/api/profiles/company/me', { token })
      .then((body) => {
        setCompanyName(body.data.companyName ?? '');
        setWebsite(body.data.website ?? '');
        setIndustry(body.data.industry ?? '');
        setDescription(body.data.description ?? '');
      })
      .catch((err) => {
        setFetchError(err instanceof ApiClientError ? err.message : 'Failed to load company profile');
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
      await apiRequest<CompanyProfile>('/api/profiles/company/me', {
        method: 'PATCH',
        token,
        body: {
          website: website.trim() || undefined,
          industry: industry.trim() || undefined,
          description: description.trim() || undefined
        }
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setSaveError(err instanceof ApiClientError ? err.message : 'Failed to save company profile');
    } finally {
      setIsSaving(false);
    }
  };

  if (isFetching) {
    return (
      <RoleGuard allowedRoles={['COMPANY']}>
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
    <RoleGuard allowedRoles={['COMPANY']}>
      <div className="mx-auto w-full max-w-xl">
        <h1 className="text-2xl font-bold text-fg">Company Profile</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Update how you present your company to candidates. Company name is locked after onboarding.
        </p>

        {fetchError && (
          <p className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {fetchError}
          </p>
        )}

        <form onSubmit={(e) => void saveProfile(e)} className="mt-6 space-y-5">
          {/* Locked: Company name */}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-fg">
              Company name
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-border bg-muted-bg px-3 py-2.5 text-sm text-fg-muted">
              <Lock className="h-3.5 w-3.5 shrink-0 text-fg-muted/60" aria-hidden />
              <span>{companyName || '—'}</span>
            </div>
            <p className="mt-1 text-xs text-fg-muted/70">
              Locked after onboarding to prevent identity changes.
            </p>
          </div>

          {/* Editable: Website */}
          <div>
            <label htmlFor="website" className="mb-1.5 block text-sm font-medium text-fg">
              Website
            </label>
            <input
              id="website"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              maxLength={2000}
              placeholder="https://yourcompany.com"
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-fg outline-none ring-brand/20 focus:border-brand focus:ring-2"
            />
          </div>

          {/* Editable: Industry */}
          <div>
            <label htmlFor="industry" className="mb-1.5 block text-sm font-medium text-fg">
              Industry
            </label>
            <input
              id="industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              maxLength={200}
              placeholder="e.g. Software, Fintech, Healthcare…"
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm text-fg outline-none ring-brand/20 focus:border-brand focus:ring-2"
            />
          </div>

          {/* Editable: Description */}
          <div>
            <label htmlFor="description" className="mb-1.5 block text-sm font-medium text-fg">
              Description
            </label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={5}
              maxLength={5000}
              placeholder="What your company does, your culture, what you look for in candidates…"
              className="w-full resize-y rounded-xl border border-border bg-surface px-3 py-2 text-sm text-fg outline-none ring-brand/20 focus:border-brand focus:ring-2"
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
