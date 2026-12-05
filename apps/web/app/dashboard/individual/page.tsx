'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { apiRequest } from '@/lib/api-client';
import { formatDateTime } from '@/lib/format-date';
import { RoleGuard } from '@/components/guards/RoleGuard';
import { useAuth } from '@/providers/AuthProvider';
import {
  CardList,
  EmptyState,
  PageHeader,
  Pipeline,
  SectionHead,
  StatStrip,
  Tag,
} from '@/components/ui/primitives';

type Evaluation = {
  id: string;
  stage1Status: string;
  stage2Status: string;
  stage1Score: number | null;
  stage1MaxScore: number | null;
  stage2Score: number | null;
  stage2MaxScore: number | null;
  finalScore: number | null;
};

type MyApplication = {
  applicationId: string;
  jobId: string;
  jobTitle: string;
  category: string | null;
  organizationName: string;
  responseStatus: 'DRAFT' | 'SUBMITTED' | 'NOT_STARTED';
  submittedAt: string | null;
  evaluation: Evaluation | null;
};

type JobRow = {
  id: string;
  title: string;
  dueAt: string;
  organizationName: string;
  jobField: string | null;
  isPastDue: boolean;
};

function firstName(username: string) {
  const w = username.replace(/[._-]+/g, ' ').trim().split(' ')[0] ?? '';
  return w ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : 'there';
}

/** Where the application is in the pipeline, and what (if anything) the candidate should do next. */
function progressOf(a: MyApplication): {
  reached: 0 | 1 | 2 | 3 | 4;
  label: string;
  tone: 'ok' | 'warn' | 'info' | 'neutral';
  action?: { href: string; text: string };
} {
  if (a.responseStatus !== 'SUBMITTED') {
    return {
      reached: 0,
      label: 'Draft',
      tone: 'neutral',
      action: { href: `/dashboard/individual/jobs/${a.jobId}`, text: 'Continue' },
    };
  }
  const ev = a.evaluation;
  if (!ev || ['PENDING', 'PROCESSING'].includes(ev.stage1Status)) return { reached: 1, label: 'Scoring submission', tone: 'info' };
  if (ev.stage1Status === 'FAILED') return { reached: 1, label: 'Needs admin attention', tone: 'warn' };
  if (ev.finalScore !== null) return { reached: 4, label: 'Verified', tone: 'ok' };
  switch (ev.stage2Status) {
    case 'ACTIVE':
    case 'RESCHEDULED':
      return {
        reached: 2,
        label: 'Interview ready',
        tone: 'ok',
        action: { href: `/dashboard/individual/stage2/consent?evaluationId=${ev.id}`, text: 'Start interview' },
      };
    case 'IN_PROGRESS':
      return { reached: 2, label: 'Interview in progress', tone: 'info' };
    case 'COMPLETED':
      return { reached: 3, label: 'Scoring interview', tone: 'info' };
    case 'FORFEITED':
    case 'INCOMPLETE':
      return { reached: 2, label: 'Interview missed', tone: 'warn' };
    default:
      return { reached: 2, label: 'Preparing interview', tone: 'info' };
  }
}

export default function IndividualDashboardHome() {
  const { token, user } = useAuth();
  const [apps, setApps] = useState<MyApplication[]>([]);
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let live = true;
    const load = async () => {
      const [a, j] = await Promise.allSettled([
        apiRequest<{ applications: MyApplication[] }>('/api/job-applications/me', { token }),
        apiRequest<{ jobs: JobRow[] }>('/api/job-postings', { token }),
      ]);
      if (!live) return;
      if (a.status === 'fulfilled') setApps(a.value.data.applications);
      if (j.status === 'fulfilled') setJobs(j.value.data.jobs);
      setLoading(false);
    };
    void load();
    // Evaluations finish in the background — refresh while anything is still moving.
    const t = window.setInterval(() => void load(), 6000);
    return () => {
      live = false;
      window.clearInterval(t);
    };
  }, [token]);

  const applied = useMemo(() => new Set(apps.map((a) => a.jobId)), [apps]);
  const open = useMemo(() => jobs.filter((j) => !j.isPastDue && !applied.has(j.id)), [jobs, applied]);
  const best = useMemo(() => {
    const scores = apps.map((a) => a.evaluation?.finalScore).filter((s): s is number => s != null);
    return scores.length ? Math.max(...scores) : null;
  }, [apps]);
  const interviewReady = apps.filter((a) => progressOf(a).label === 'Interview ready').length;
  const name = firstName(user?.username ?? user?.clerkUserId ?? '');

  return (
    <RoleGuard allowedRoles={['INDIVIDUAL']}>
      <div className="mx-auto w-full max-w-[1080px] space-y-10">
        <PageHeader
          eyebrow="Overview"
          title={
            <>
              Good to see you, <em>{name}.</em>
            </>
          }
          lede="Ship a real project, get scored against the company's rubric, then defend it in a short interview."
          actions={
            <Link href="/dashboard/individual/jobs" className="btn-primary">
              Browse challenges
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          }
        />

        <StatStrip
          stats={[
            { label: 'Open challenges', value: loading ? '–' : open.length, hint: 'not yet attempted' },
            { label: 'Submitted', value: loading ? '–' : apps.filter((a) => a.responseStatus === 'SUBMITTED').length },
            { label: 'Interview ready', value: loading ? '–' : interviewReady, hint: interviewReady ? 'waiting on you' : undefined },
            { label: 'Best score', value: best === null ? '—' : best.toFixed(0), hint: best === null ? 'no verified result yet' : 'out of 100' },
          ]}
        />

        <section>
          <SectionHead title="Your submissions" />
          {apps.length === 0 ? (
            <EmptyState
              title="Nothing submitted yet"
              body="Pick a challenge, build it against the real API, and submit your repo. Your progress will show up here."
              action={
                <Link href="/dashboard/individual/jobs" className="btn-ink">
                  Find a challenge
                </Link>
              }
            />
          ) : (
            <CardList>
              {apps.map((a) => {
                const p = progressOf(a);
                const ev = a.evaluation;
                return (
                  <li key={a.applicationId} className="grid items-center gap-x-6 gap-y-3 p-5 md:grid-cols-[1fr_auto_auto]">
                    <div className="min-w-0">
                      <Link
                        href={`/dashboard/individual/jobs/${a.jobId}`}
                        className="text-[16px] font-semibold text-ink hover:underline"
                      >
                        {a.jobTitle}
                      </Link>
                      <p className="mt-1 text-[13px] text-ink-3">
                        {a.organizationName}
                        {a.category ? ` · ${a.category}` : ''}
                        {a.submittedAt ? ` · submitted ${formatDateTime(a.submittedAt)}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-col items-start gap-2 md:items-end">
                      <Tag tone={p.tone}>{p.label}</Tag>
                      <Pipeline reached={p.reached} />
                    </div>

                    <div className="min-w-[8.5rem] md:text-right">
                      {p.action ? (
                        <Link href={p.action.href} className="btn-primary !py-2">
                          {p.action.text}
                          <ArrowRight className="h-4 w-4" aria-hidden />
                        </Link>
                      ) : ev?.finalScore != null ? (
                        <p className="font-display text-[34px] leading-none tabular-nums text-ink">
                          {ev.finalScore.toFixed(1)}
                          <span className="ml-1 text-[12px] font-medium text-ink-4">/100</span>
                        </p>
                      ) : (
                        <span className="text-[13px] text-ink-4">—</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </CardList>
          )}
        </section>

        <section>
          <SectionHead
            title="Open challenges"
            action={
              <Link href="/dashboard/individual/jobs" className="text-[13.5px] font-medium text-ink-3 hover:text-ink">
                View all
              </Link>
            }
          />
          {open.length === 0 && !loading ? (
            <p className="text-[14.5px] text-ink-3">You&apos;ve opened every available challenge.</p>
          ) : (
            <CardList>
              {open.slice(0, 5).map((j) => (
                <li key={j.id}>
                  <Link
                    href={`/dashboard/individual/jobs/${j.id}`}
                    className="group flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-paper"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[15.5px] font-semibold text-ink">{j.title}</p>
                      <p className="mt-0.5 text-[13px] text-ink-3">
                        {j.jobField ?? 'General'} · due {formatDateTime(j.dueAt)}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-ink-4 transition-transform group-hover:translate-x-0.5 group-hover:text-ink" aria-hidden />
                  </Link>
                </li>
              ))}
            </CardList>
          )}
        </section>
      </div>
    </RoleGuard>
  );
}
