'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  Briefcase,
  Building2,
  Clock3,
  Users,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';
import { companyDashboardSpec } from '@/data/company-dashboard.spec';

type ListCandidatesResponse = { candidates: Array<unknown>; count: number };

type CompanyProfile = {
  companyName: string;
};

const cardBase =
  'rounded-[24px] border border-[#e5e7eb] bg-white p-6 shadow-[0_18px_40px_rgba(0,0,0,0.10)]';

const spec = companyDashboardSpec;

function ProgressBarRow({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div>
      <div className="mb-2 flex justify-between text-sm">
        <span className="font-medium text-[#1f2937]">{label}</span>
        <span className="text-[#6b7280]">{value}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-[#f3f4f6]">
        <div
          className="h-full rounded-full transition-all"
          style={{ width: `${value}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

export default function CompanyDashboardHome() {
  const { token } = useAuth();
  const [count, setCount] = useState<number>(0);
  const [companyName, setCompanyName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const postSpec = spec.mainContent.postAJob;
  const [jobTitle, setJobTitle] = useState('');
  const [track, setTrack] = useState<string>(postSpec.fields[1].options[0] ?? '');
  const [location, setLocation] = useState('');
  const [employmentType, setEmploymentType] = useState<string>(postSpec.fields[3].options[0] ?? '');
  const [description, setDescription] = useState('');
  const [jobFormMessage, setJobFormMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      // Avoid permanent loading state while auth token is hydrating.
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    void (async () => {
      const [candidatesResult, profileResult] = await Promise.allSettled([
        apiRequest<ListCandidatesResponse>('/api/company/candidates', { token, timeoutMs: 8000 }),
        apiRequest<CompanyProfile>('/api/profiles/company/me', { token, timeoutMs: 8000 })
      ]);

      if (candidatesResult.status === 'fulfilled') {
        setCount(candidatesResult.value.data.count);
      } else {
        const maybeErr = candidatesResult.reason as Error;
        setCount(0);
        setError(maybeErr.message || 'Failed to load candidates');
      }

      if (profileResult.status === 'fulfilled') {
        setCompanyName(profileResult.value.data.companyName ?? '');
      } else {
        setCompanyName('');
        const maybeErr = profileResult.reason as Error;
        setError((prev) => prev ?? maybeErr.message ?? 'Failed to load company profile');
      }

      setLoading(false);
    })();
  }, [token]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.hash === '#post-job') {
      document.getElementById(postSpec.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [loading, postSpec.id]);

  const welcomeTitle = useMemo(() => {
    const template = spec.mainContent.topSection.welcomeCard.title;
    const name = companyName.trim() || 'your team';
    return template.replace('{companyName}', name);
  }, [companyName]);

  const stats = useMemo(() => {
    const base = spec.mainContent.topSection.statsCards;
    return [
      { ...base[0], value: base[0].value as number, icon: Briefcase, wrap: 'bg-[#ecfccb] text-[#65a30d]' },
      { ...base[1], value: count, icon: Users, wrap: 'bg-[#dbeafe] text-[#3b82f6]' },
      { ...base[2], value: base[2].value as number, icon: BadgeCheck, wrap: 'bg-[#dcfce7] text-[#16a34a]' },
    ];
  }, [count]);

  const handlePostJob = (e: FormEvent) => {
    e.preventDefault();
    setJobFormMessage(null);
    if (!jobTitle.trim() || !description.trim()) {
      setJobFormMessage('Please fill in the required fields.');
      return;
    }
    setJobFormMessage(
      'Thanks — job listing preview saved in this demo. Connect a jobs API to publish live listings.',
    );
  };

  return (
    <RoleGuard allowedRoles={['COMPANY']}>
      <div className="mx-auto w-full max-w-[1440px] space-y-6">
        {loading && (
          <p className="rounded-[24px] border border-[#e5e7eb] bg-white/90 px-6 py-8 text-center text-[#6b7280] shadow-sm">
            Loading…
          </p>
        )}
        {error && (
          <p className="rounded-[24px] border border-red-200 bg-red-50 px-6 py-4 text-red-700 shadow-sm" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && (
          <>
            <section className={`${cardBase} relative overflow-hidden`}>
              <div
                className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[#d9f99d]/40 blur-2xl"
                aria-hidden
              />
              <div className="relative">
                <h1 className="text-2xl font-bold tracking-tight text-[#1f2937] sm:text-[1.75rem]">
                  {welcomeTitle}
                </h1>
                <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-[#6b7280]">
                  {spec.mainContent.topSection.welcomeCard.subtitle}
                </p>
              </div>
            </section>

            {/* Dedicated Post a Job section (spec.mainContent.postAJob) */}
            <section
              id={postSpec.id}
              className={`${cardBase} scroll-mt-28 border-[#84cc16]/35 bg-gradient-to-br from-white via-white to-[#f7fee7]`}
            >
              <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#d9f99d] bg-[#ecfccb]/80 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#365314]">
                Hiring
              </div>
              <h2 className="text-xl font-bold text-[#1f2937]">{postSpec.title}</h2>
              <p className="mt-2 max-w-3xl text-[15px] leading-relaxed text-[#6b7280]">{postSpec.subtitle}</p>

              <form onSubmit={handlePostJob} className="mt-6 space-y-5">
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="md:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium text-[#1f2937]" htmlFor="job-title">
                      {postSpec.fields[0].label}
                    </label>
                    <input
                      id="job-title"
                      required
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder={postSpec.fields[0].placeholder}
                      className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] text-[#1f2937] outline-none ring-[#84cc16]/25 transition focus:border-[#84cc16] focus:ring-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#1f2937]" htmlFor="job-track">
                      {postSpec.fields[1].label}
                    </label>
                    <select
                      id="job-track"
                      required
                      value={track}
                      onChange={(e) => setTrack(e.target.value)}
                      className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] text-[#1f2937] outline-none ring-[#84cc16]/25 focus:border-[#84cc16] focus:ring-2"
                    >
                      {postSpec.fields[1].options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#1f2937]" htmlFor="job-location">
                      {postSpec.fields[2].label}
                    </label>
                    <input
                      id="job-location"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder={postSpec.fields[2].placeholder}
                      className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] text-[#1f2937] outline-none ring-[#84cc16]/25 focus:border-[#84cc16] focus:ring-2"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-[#1f2937]" htmlFor="job-type">
                      {postSpec.fields[3].label}
                    </label>
                    <select
                      id="job-type"
                      required
                      value={employmentType}
                      onChange={(e) => setEmploymentType(e.target.value)}
                      className="w-full rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] text-[#1f2937] outline-none ring-[#84cc16]/25 focus:border-[#84cc16] focus:ring-2"
                    >
                      {postSpec.fields[3].options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="mb-1.5 block text-sm font-medium text-[#1f2937]" htmlFor="job-desc">
                      {postSpec.fields[4].label}
                    </label>
                    <textarea
                      id="job-desc"
                      required
                      rows={postSpec.fields[4].rows}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={postSpec.fields[4].placeholder}
                      className="min-h-[140px] w-full resize-y rounded-2xl border border-[#e5e7eb] bg-[#f8fafc] px-4 py-3 text-[15px] text-[#1f2937] outline-none ring-[#84cc16]/25 focus:border-[#84cc16] focus:ring-2"
                    />
                  </div>
                </div>

                {jobFormMessage ? (
                  <p
                    className="rounded-2xl border border-[#d9f99d] bg-[#f7fee7] px-4 py-3 text-sm text-[#365314]"
                    role="status"
                  >
                    {jobFormMessage}
                  </p>
                ) : null}

                <button
                  type="submit"
                  className="rounded-2xl bg-[#84cc16] px-8 py-3.5 text-[15px] font-semibold text-white shadow-[0_8px_24px_rgba(132,204,22,0.35)] transition hover:-translate-y-0.5 hover:bg-[#65a30d]"
                >
                  {postSpec.submitButton.label}
                </button>
                <p className="text-xs text-[#6b7280]">{postSpec.note}</p>
              </form>
            </section>

            <section className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {stats.map((s) => {
                const Icon = s.icon;
                return (
                  <div key={s.title} className={cardBase}>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-[#6b7280]">{s.title}</p>
                        <p className="mt-2 text-3xl font-bold tabular-nums text-[#1f2937]">{s.value}</p>
                      </div>
                      <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${s.wrap}`}>
                        <Icon className="h-6 w-6" aria-hidden />
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>

            <div className="grid gap-6 xl:grid-cols-12">
              <div className="space-y-6 xl:col-span-8">
                <section className={cardBase}>
                  <h2 className="text-lg font-bold text-[#1f2937]">
                    {spec.mainContent.centerPanels[0].title}
                  </h2>
                  <div className="mt-6 space-y-5">
                    {spec.mainContent.centerPanels[0].progressBars.map((bar) => (
                      <ProgressBarRow
                        key={bar.label}
                        label={bar.label}
                        value={bar.value}
                        color={bar.color}
                      />
                    ))}
                  </div>
                </section>

                <section className={cardBase}>
                  <h2 className="text-lg font-bold text-[#1f2937]">
                    {spec.mainContent.centerPanels[1].title}
                  </h2>
                  <ul className="mt-5 divide-y divide-[#e5e7eb]">
                    {spec.mainContent.centerPanels[1].items.map((row) => (
                      <li key={row.text} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#f3f4f6] text-[#84cc16]">
                          {row.icon === 'users' ? (
                            <Users className="h-5 w-5" />
                          ) : row.icon === 'building_2' ? (
                            <Building2 className="h-5 w-5" />
                          ) : (
                            <BadgeCheck className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#1f2937]">{row.text}</p>
                          <p className="text-sm text-[#6b7280]">{row.time}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>

              <div className="space-y-6 xl:col-span-4">
                <section className={cardBase}>
                  <h2 className="text-lg font-bold text-[#1f2937]">
                    {spec.mainContent.rightSidebarPanels[0].title}
                  </h2>
                  <ul className="mt-4 space-y-3">
                    {spec.mainContent.rightSidebarPanels[0].items.map((row) => (
                      <li
                        key={row.name}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-[#e5e7eb] bg-[#fafafa] px-3 py-3"
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#1f2937]">{row.name}</p>
                          <p className="text-xs text-[#6b7280]">{row.track}</p>
                        </div>
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{
                            backgroundColor:
                              row.color === 'primary'
                                ? '#84cc16'
                                : row.color === 'info'
                                  ? '#3b82f6'
                                  : '#ca8a04',
                          }}
                          aria-hidden
                        />
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={spec.mainContent.rightSidebarPanels[0].footerLink.href}
                    className="mt-5 inline-block text-sm font-semibold text-[#84cc16] transition hover:text-[#65a30d] hover:underline"
                  >
                    {spec.mainContent.rightSidebarPanels[0].footerLink.label}
                  </Link>
                </section>

                <section className={cardBase}>
                  <h2 className="text-lg font-bold text-[#1f2937]">
                    {spec.mainContent.rightSidebarPanels[1].title}
                  </h2>
                  <ul className="mt-4 space-y-3">
                    {spec.mainContent.rightSidebarPanels[1].items.map((row) => (
                      <li
                        key={row.title}
                        className="flex gap-3 rounded-2xl border border-[#e5e7eb] bg-[#fafafa] px-3 py-3"
                      >
                        <Clock3 className="mt-0.5 h-5 w-5 shrink-0 text-[#84cc16]" aria-hidden />
                        <div>
                          <p className="text-sm font-semibold text-[#1f2937]">{row.title}</p>
                          <p className="text-xs text-[#6b7280]">{row.detail}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            </div>
          </>
        )}
      </div>
    </RoleGuard>
  );
}
