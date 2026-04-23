'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  Clock,
  Eye,
  MonitorSmartphone,
  Shield,
  XCircle
} from 'lucide-react';
import { RoleGuard } from '@/components/guards/RoleGuard';

const RULES = [
  {
    icon: Clock,
    title: '5 minutes per question',
    body: 'Each question has a strict 5-minute timer. When time runs out, your current answer is auto-saved and you move to the next question.'
  },
  {
    icon: Eye,
    title: 'Stay on this tab',
    body: 'Do not switch tabs, open new windows, or minimise the browser. Each focus-loss event is logged and visible to the employer.'
  },
  {
    icon: MonitorSmartphone,
    title: 'No external assistance',
    body: 'You must answer independently. Do not use AI tools, collaborate with others, or copy from external sources during the session.'
  },
  {
    icon: Shield,
    title: 'Single attempt',
    body: 'Once you start, the session is live. Closing the window forfeits the attempt. If you experience a genuine technical issue, request a reschedule before entering.'
  },
  {
    icon: AlertTriangle,
    title: 'Violations are recorded',
    body: 'Tab switches, window blurs, cursor exits, and copy/paste actions are all recorded as proctoring events and reviewed by the employer.'
  },
  {
    icon: XCircle,
    title: 'No going back',
    body: 'Answers are locked the moment you move to the next question. You cannot revisit previous questions.'
  }
];

function ConsentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const evaluationId = searchParams.get('evaluationId') ?? '';

  const [agreed, setAgreed] = useState(false);

  const handleEnter = () => {
    if (!agreed || !evaluationId) return;
    router.push(`/stage2/${evaluationId}`);
  };

  const handleBack = () => router.back();

  return (
    <div className="mx-auto w-full max-w-2xl space-y-6">
      <div className="text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1f2937] shadow-lg">
          <Shield className="h-7 w-7 text-[#84cc16]" aria-hidden />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-[#1f2937]">Stage 2 — Verification Round</h1>
        <p className="mt-2 text-sm text-[#6b7280]">
          Read the rules carefully before you begin. This session is proctored and timed.
        </p>
      </div>

      <div className="rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-sm">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-[#374151]">
          Session rules
        </h2>
        <ul className="space-y-5">
          {RULES.map((rule) => {
            const Icon = rule.icon;
            return (
              <li key={rule.title} className="flex gap-4">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#f3f4f6]">
                  <Icon className="h-4 w-4 text-[#374151]" aria-hidden />
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#1f2937]">{rule.title}</p>
                  <p className="mt-0.5 text-sm text-[#6b7280]">{rule.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
        <p className="text-sm font-semibold text-amber-900">Before you proceed</p>
        <p className="mt-1 text-sm text-amber-800">
          Make sure you are in a quiet environment with a stable internet connection and at least
          30 minutes of uninterrupted time. Once you click "Enter session", the clock starts
          immediately.
        </p>
      </div>

      <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-[#e5e7eb] bg-white p-5 shadow-sm">
        <div className="relative mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
          <div
            className={`flex h-5 w-5 items-center justify-center rounded border-2 transition-colors ${
              agreed ? 'border-[#84cc16] bg-[#84cc16]' : 'border-[#d1d5db] bg-white'
            }`}
          >
            {agreed && <CheckSquare className="h-3.5 w-3.5 text-white" aria-hidden />}
          </div>
        </div>
        <p className="text-sm text-[#374151]">
          I have read and understand all the rules. I am ready to begin and accept that my session
          activity will be monitored and shared with the employer.
        </p>
      </label>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="rounded-xl border border-[#e5e7eb] px-5 py-3 text-sm font-semibold text-[#374151] hover:bg-[#f9fafb]"
        >
          Go back
        </button>
        <button
          type="button"
          disabled={!agreed || !evaluationId}
          onClick={handleEnter}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#1f2937] py-3 text-sm font-semibold text-white shadow-sm hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Shield className="h-4 w-4" aria-hidden />
          Enter session
        </button>
      </div>
    </div>
  );
}

export default function Stage2ConsentPage() {
  return (
    <RoleGuard allowedRoles={['INDIVIDUAL']}>
      <Suspense
        fallback={
          <div className="flex h-64 items-center justify-center text-sm text-[#6b7280]">
            Loading…
          </div>
        }
      >
        <ConsentContent />
      </Suspense>
    </RoleGuard>
  );
}
