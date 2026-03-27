'use client';

import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api-client';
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [website, setWebsite] = useState('');
  const [industry, setIndustry] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    setError(null);
    void apiRequest<CompanyProfile>('/api/profiles/company/me', { token })
      .then((body) => {
        setCompanyName(body.data.companyName ?? '');
        setWebsite(body.data.website ?? '');
        setIndustry(body.data.industry ?? '');
        setDescription(body.data.description ?? '');
      })
      .catch((err) => {
        const e = err as Error;
        setError(e.message || 'Failed to load company profile');
      })
      .finally(() => setLoading(false));
  }, [token]);

  const saveProfile = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    const payload = {
      companyName: companyName.trim(),
      website: website.trim() ? website.trim() : undefined,
      industry: industry.trim() ? industry.trim() : undefined,
      description: description.trim() ? description.trim() : undefined
    };

    try {
      await apiRequest<CompanyProfile>('/api/profiles/company/me', {
        method: 'PATCH',
        token,
        body: payload
      });
    } catch (err) {
      const e = err as Error;
      setError(e.message || 'Failed to save company profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <RoleGuard allowedRoles={['COMPANY']}>
      <div>
        <h1 className="text-2xl font-semibold">Company Profile</h1>
        <p className="text-sm text-fg-muted mt-2">Update how you present your company to candidates.</p>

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
              <label className="block text-sm font-medium" htmlFor="companyName">
                Company name
              </label>
              <input
                id="companyName"
                className="mt-1 w-full border rounded px-3 py-2"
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
                id="website"
                className="mt-1 w-full border rounded px-3 py-2"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="industry">
                Industry
              </label>
              <input
                id="industry"
                className="mt-1 w-full border rounded px-3 py-2"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-medium" htmlFor="description">
                Description
              </label>
              <textarea
                id="description"
                className="mt-1 w-full border rounded px-3 py-2 min-h-[120px]"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div>
              <button type="submit" className="rounded px-4 py-2 bg-brand text-brand-fg">
                Save
              </button>
            </div>
          </form>
        )}
      </div>
    </RoleGuard>
  );
}

