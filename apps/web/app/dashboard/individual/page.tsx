'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  Clock3,
  FolderCheck,
  Shield,
  Sparkles,
} from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';

type SubmissionListItem = {
  id: string;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'WITHDRAWN';
};

type SkillProfile = {
  id: string;
};

const cardBase =
  'rounded-[24px] border border-[#e5e7eb] bg-white p-6 shadow-[0_18px_40px_rgba(0,0,0,0.10)]';

function displayNameFromUsername(username: string) {
  const cleaned = username.replace(/[._-]+/g, ' ').trim();
  return cleaned
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function DonutOverall({ value }: { value: number }) {
  return (
    <div className="relative mx-auto flex h-44 w-44 items-center justify-center">
      <div
        className="absolute inset-0 rounded-full"
        style={{
          background: `conic-gradient(#65a30d ${value * 3.6}deg, #d9f99d 0deg)`,
        }}
        aria-hidden
      />
      <div className="absolute inset-5 flex flex-col items-center justify-center rounded-full bg-white text-center shadow-inner">
        <span className="text-3xl font-bold text-[#1f2937]">{value}%</span>
        <span className="mt-1 max-w-[5rem] text-xs leading-tight text-[#6b7280]">Overall Progress</span>
      </div>
    </div>
  );
}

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

export default function IndividualDashboardHome() {
  const { token, user } = useAuth();

  const [submissions, setSubmissions] = useState<SubmissionListItem[]>([]);
  const [profiles, setProfiles] = useState<SkillProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const welcomeName = user ? displayNameFromUsername(user.username ?? user.clerkUserId) : 'Alex';

  useEffect(() => {
    if (!token) {
      // Avoid permanent loading state while auth token is hydrating.
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    void (async () => {
      const [submissionsResult, profilesResult] = await Promise.allSettled([
        apiRequest<SubmissionListItem[]>('/api/submissions/me', { token, timeoutMs: 8000 }),
        apiRequest<SkillProfile[]>('/api/skill-profiles/me', { token, timeoutMs: 8000 })
      ]);

      if (submissionsResult.status === 'fulfilled') {
        setSubmissions(submissionsResult.value.data);
      } else {
        const maybeErr = submissionsResult.reason as Error;
        setSubmissions([]);
        setError(maybeErr.message || 'Failed to load submissions');
      }

      if (profilesResult.status === 'fulfilled') {
        setProfiles(profilesResult.value.data);
      } else {
        const maybeErr = profilesResult.reason as Error;
        setProfiles([]);
        setError((prev) => prev ?? maybeErr.message ?? 'Failed to load skill profiles');
      }

      setLoading(false);
    })();
  }, [token]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.hash === '#messages') {
      document.getElementById('messages')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [loading]);

  const submittedCount = useMemo(() => submissions.filter((s) => s.status === 'SUBMITTED').length, [submissions]);

  const stats = useMemo(
    () => [
      {
        title: 'Skills Verified',
        value: profiles.length,
        icon: BadgeCheck,
        iconWrap: 'bg-[#ecfccb] text-[#65a30d]',
      },
      {
        title: 'Projects Completed',
        value: submittedCount,
        icon: FolderCheck,
        iconWrap: 'bg-[#dcfce7] text-[#16a34a]',
      },
      {
        title: 'Job Matches',
        value: 15,
        icon: Briefcase,
        iconWrap: 'bg-[#dbeafe] text-[#3b82f6]',
      },
    ],
    [profiles.length, submittedCount],
  );

  return (
    <RoleGuard allowedRoles={['INDIVIDUAL']}>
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
                  Welcome Back, {welcomeName}!
                </h1>
                <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-[#6b7280]">
                  Showcasing your skills and achievements.
                </p>
              </div>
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
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl ${s.iconWrap}`}
                      >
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
                  <h2 className="text-lg font-bold text-[#1f2937]">My Skill Progress</h2>
                  <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:items-center">
                    <DonutOverall value={85} />
                    <div className="space-y-5">
                      <ProgressBarRow label="Coding Proficiency" value={85} color="#65a30d" />
                      <ProgressBarRow label="Communication" value={70} color="#84cc16" />
                      <ProgressBarRow label="Problem Solving" value={60} color="#a3e635" />
                    </div>
                  </div>
                </section>

                <section className={cardBase}>
                  <h2 className="text-lg font-bold text-[#1f2937]">Recent Projects</h2>
                  <ul className="mt-5 divide-y divide-[#e5e7eb]">
                    {[
                      {
                        name: 'E-Commerce Website Development',
                        status: 'Completed',
                        color: '#16a34a',
                        Icon: CheckCircle2,
                      },
                      {
                        name: 'Machine Learning App',
                        status: 'In Progress',
                        color: '#eab308',
                        Icon: Clock3,
                      },
                      {
                        name: 'Portfolio Site Redesign',
                        status: 'Completed',
                        color: '#16a34a',
                        Icon: CheckCircle2,
                      },
                    ].map((row) => (
                      <li key={row.name} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                        <div
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
                          style={{ backgroundColor: `${row.color}18`, color: row.color }}
                        >
                          <row.Icon className="h-5 w-5" aria-hidden />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#1f2937]">{row.name}</p>
                          <p className="text-sm" style={{ color: row.color }}>
                            {row.status}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4">
                    <Link
                      href="/dashboard/individual/submissions"
                      className="text-sm font-semibold text-[#84cc16] transition hover:text-[#65a30d] hover:underline"
                    >
                      View all submissions
                    </Link>
                  </div>
                </section>
              </div>

              <div className="space-y-6 xl:col-span-4">
                <section className={cardBase}>
                  <h2 className="text-lg font-bold text-[#1f2937]">Opportunities for You</h2>
                  <ul className="mt-4 space-y-3">
                    {[
                      {
                        role: 'Frontend Developer',
                        company: 'TechCorp',
                        Icon: BadgeCheck,
                        color: '#16a34a',
                      },
                      {
                        role: 'UX Designer',
                        company: 'Creative Studio',
                        Icon: Sparkles,
                        color: '#ca8a04',
                      },
                      {
                        role: 'Internship',
                        company: 'Innovate Labs',
                        Icon: Briefcase,
                        color: '#3b82f6',
                      },
                    ].map((job) => (
                      <li
                        key={job.role}
                        className="flex items-center gap-3 rounded-2xl border border-[#e5e7eb] bg-[#fafafa] px-3 py-3"
                      >
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: `${job.color}14`, color: job.color }}
                        >
                          <job.Icon className="h-5 w-5" aria-hidden />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#1f2937]">{job.role}</p>
                          <p className="text-xs text-[#6b7280]">{job.company}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/dashboard/individual/tracks"
                    className="mt-5 inline-block text-sm font-semibold text-[#84cc16] transition hover:text-[#65a30d] hover:underline"
                  >
                    View All Jobs
                  </Link>
                </section>

                <section className={cardBase}>
                  <h2 className="text-lg font-bold text-[#1f2937]">Certifications</h2>
                  <ul className="mt-4 space-y-3">
                    {[
                      { name: 'JavaScript Expert', Icon: Award, color: '#ca8a04' },
                      { name: 'Python Developer', Icon: BadgeCheck, color: '#3b82f6' },
                      { name: 'AWS Certified', Icon: Shield, color: '#84cc16' },
                    ].map((c) => (
                      <li
                        key={c.name}
                        className="flex items-center gap-3 rounded-2xl border border-[#e5e7eb] bg-[#fafafa] px-3 py-3"
                      >
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: `${c.color}14`, color: c.color }}
                        >
                          <c.Icon className="h-5 w-5" aria-hidden />
                        </div>
                        <p className="text-sm font-semibold text-[#1f2937]">{c.name}</p>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/dashboard/individual/skills"
                    className="mt-5 inline-block text-sm font-semibold text-[#84cc16] transition hover:text-[#65a30d] hover:underline"
                  >
                    View All
                  </Link>
                </section>

                <section id="messages" className={`${cardBase} scroll-mt-28`}>
                  <h2 className="text-lg font-bold text-[#1f2937]">Messages</h2>
                  <ul className="mt-4 space-y-4">
                    {[
                      { sender: 'Hiring Manager', subject: 'Interview Details', time: '2h ago', initials: 'HM' },
                      { sender: 'Emma R.', subject: 'Great job on your project!', time: '1d ago', initials: 'ER' },
                      {
                        sender: 'Career Coach',
                        subject: 'Let’s discuss your goals',
                        time: '3d ago',
                        initials: 'CC',
                      },
                    ].map((m) => (
                      <li key={m.sender + m.time} className="flex gap-3">
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                          style={{ backgroundColor: '#65a30d' }}
                        >
                          {m.initials}
                        </span>
                        <div className="min-w-0 flex-1 border-b border-[#e5e7eb] pb-4 last:border-0 last:pb-0">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="text-sm font-semibold text-[#1f2937]">{m.sender}</p>
                            <p className="text-xs text-[#6b7280]">{m.time}</p>
                          </div>
                          <p className="mt-1 text-sm text-[#6b7280]">{m.subject}</p>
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
