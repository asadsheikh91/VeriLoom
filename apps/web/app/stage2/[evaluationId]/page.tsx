'use client';

import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle, Clock, Loader2, Shield, SkipForward } from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { useAuth } from '@/providers/AuthProvider';

const QUESTION_TIME_SECS = 5 * 60; // 5 minutes

type Stage2Question = {
  id: string;
  order: number;
  questionText: string;
};

type SessionData = {
  evaluationId: string;
  questions: Stage2Question[];
  startedAt: string;
  windowEnd: string;
};

type ProctoringEventType =
  | 'TAB_SWITCH'
  | 'WINDOW_BLUR'
  | 'COPY_ATTEMPT'
  | 'PASTE_ATTEMPT'
  | 'CURSOR_EXIT'
  | 'FULLSCREEN_EXIT'
  | 'RIGHT_CLICK';

type SessionPhase = 'loading' | 'active' | 'submitting' | 'done' | 'forfeited' | 'error';

export default function Stage2ProctorPage() {
  const params = useParams();
  const router = useRouter();
  const evaluationId = String(params.evaluationId ?? '');
  const { token } = useAuth();

  const [phase, setPhase] = useState<SessionPhase>('loading');
  const [session, setSession] = useState<SessionData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [lockedQuestions, setLockedQuestions] = useState<Set<string>>(new Set());
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_SECS);

  const [actionBusy, setActionBusy] = useState(false);
  const [finalMsg, setFinalMsg] = useState('');

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const proctoringQueueRef = useRef<ProctoringEventType[]>([]);
  const isSendingProctoringRef = useRef(false);
  const hasStartedRef = useRef(false);

  // ─── Start session ─────────────────────────────────────────────
  const startSession = useCallback(async () => {
    if (!token || !evaluationId || hasStartedRef.current) return;
    hasStartedRef.current = true;
    try {
      const res = await apiRequest<{ session: SessionData }>(
        `/api/job-evaluations/${evaluationId}/stage2/start`,
        { method: 'POST', token }
      );
      setSession(res.data.session);
      setTimeLeft(QUESTION_TIME_SECS);
      setPhase('active');
    } catch (e) {
      setLoadError(e instanceof ApiClientError ? e.message : 'Failed to start session');
      setPhase('error');
    }
  }, [token, evaluationId]);

  useEffect(() => {
    void startSession();
  }, [startSession]);

  // ─── Per-question countdown timer ──────────────────────────────
  useEffect(() => {
    if (phase !== 'active') return;
    if (timerRef.current) clearInterval(timerRef.current);
    setTimeLeft(QUESTION_TIME_SECS);

    timerRef.current = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timerRef.current!);
          // auto-advance when time runs out
          void autoAdvance();
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIdx, phase]);

  const autoAdvance = async () => {
    if (!session) return;
    const question = session.questions[currentIdx];
    if (!question) return;
    // lock answer (even if blank = skipped)
    await lockCurrentAnswer(question.id, answers[question.id] ?? '');
    advanceOrComplete();
  };

  const advanceOrComplete = () => {
    if (!session) return;
    if (currentIdx < session.questions.length - 1) {
      setCurrentIdx((i) => i + 1);
    } else {
      void completeSession();
    }
  };

  // ─── Lock answer ───────────────────────────────────────────────
  const lockCurrentAnswer = async (questionId: string, answerText: string) => {
    if (!token || lockedQuestions.has(questionId)) return;
    try {
      await apiRequest(
        `/api/job-evaluations/${evaluationId}/stage2/questions/${questionId}/answer`,
        {
          method: 'PUT',
          token,
          body: { answerText: answerText.trim() || '' }
        }
      );
      setLockedQuestions((prev) => new Set(prev).add(questionId));
    } catch {
      // silent — best effort
    }
  };

  // ─── Complete session ──────────────────────────────────────────
  const completeSession = async () => {
    if (!token || !session) return;
    if (timerRef.current) clearInterval(timerRef.current);
    setPhase('submitting');
    try {
      await apiRequest(`/api/job-evaluations/${evaluationId}/stage2/complete`, {
        method: 'POST',
        token
      });
      setFinalMsg('Session complete! Your answers have been submitted for scoring.');
      setPhase('done');
    } catch (e) {
      setFinalMsg(e instanceof ApiClientError ? e.message : 'Failed to complete session');
      setPhase('error');
    }
  };

  // ─── Forfeit ───────────────────────────────────────────────────
  const forfeitSession = async () => {
    if (!token || !session) return;
    if (timerRef.current) clearInterval(timerRef.current);
    setPhase('submitting');
    try {
      await apiRequest(`/api/job-evaluations/${evaluationId}/stage2/forfeit`, {
        method: 'POST',
        token
      });
      setFinalMsg('You have forfeited the session. Contact the employer if this was a mistake.');
      setPhase('forfeited');
    } catch {
      setPhase('forfeited');
    }
  };

  // ─── Proctoring events ─────────────────────────────────────────
  const sendProctoringEvents = useCallback(async () => {
    if (!token || isSendingProctoringRef.current || proctoringQueueRef.current.length === 0) return;
    const events = [...proctoringQueueRef.current];
    proctoringQueueRef.current = [];
    isSendingProctoringRef.current = true;
    try {
      for (const eventType of events) {
        await apiRequest(`/api/job-evaluations/${evaluationId}/proctoring-events`, {
          method: 'POST',
          token,
          body: { eventType }
        });
      }
    } catch {
      // silent
    } finally {
      isSendingProctoringRef.current = false;
    }
  }, [token, evaluationId]);

  const logEvent = useCallback(
    (type: ProctoringEventType) => {
      if (phase !== 'active') return;
      proctoringQueueRef.current.push(type);
      void sendProctoringEvents();
    },
    [phase, sendProctoringEvents]
  );

  // ─── Proctoring event listeners ────────────────────────────────
  useEffect(() => {
    if (phase !== 'active') return;

    const onVisibilityChange = () => {
      if (document.hidden) logEvent('TAB_SWITCH');
    };
    const onBlur = () => logEvent('WINDOW_BLUR');
    const onCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      logEvent('COPY_ATTEMPT');
    };
    const onPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      logEvent('PASTE_ATTEMPT');
    };
    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      logEvent('RIGHT_CLICK');
    };
    const onMouseLeave = () => logEvent('CURSOR_EXIT');

    const onFullscreenChange = () => {
      if (!document.fullscreenElement) logEvent('FULLSCREEN_EXIT');
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onBlur);
    document.addEventListener('copy', onCopy);
    document.addEventListener('paste', onPaste);
    document.addEventListener('contextmenu', onContextMenu);
    document.documentElement.addEventListener('mouseleave', onMouseLeave);
    document.addEventListener('fullscreenchange', onFullscreenChange);

    // request fullscreen
    if (document.documentElement.requestFullscreen) {
      void document.documentElement.requestFullscreen().catch(() => {
        logEvent('FULLSCREEN_EXIT');
      });
    }

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('contextmenu', onContextMenu);
      document.documentElement.removeEventListener('mouseleave', onMouseLeave);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
    };
  }, [phase, logEvent]);

  // ─── Forfeit on unload ─────────────────────────────────────────
  useEffect(() => {
    if (phase !== 'active') return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'Leaving this page will forfeit your Stage 2 session.';
      return e.returnValue;
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [phase]);

  // ─── Save and skip / next ──────────────────────────────────────
  const handleSaveAndNext = async () => {
    if (!session || actionBusy) return;
    const question = session.questions[currentIdx];
    if (!question) return;
    setActionBusy(true);
    if (timerRef.current) clearInterval(timerRef.current);
    await lockCurrentAnswer(question.id, answers[question.id] ?? '');
    setActionBusy(false);
    advanceOrComplete();
  };

  const handleSkip = async () => {
    if (!session || actionBusy) return;
    const question = session.questions[currentIdx];
    if (!question) return;
    setActionBusy(true);
    if (timerRef.current) clearInterval(timerRef.current);
    await lockCurrentAnswer(question.id, '');
    setActionBusy(false);
    advanceOrComplete();
  };

  // ─── Render helpers ────────────────────────────────────────────
  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const timerUrgent = timeLeft <= 60;
  const currentQuestion = session?.questions[currentIdx];

  if (phase === 'loading') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0f172a] text-white">
        <Loader2 className="h-8 w-8 animate-spin text-[#84cc16]" aria-hidden />
        <p className="text-sm text-slate-400">Starting your verification session…</p>
      </div>
    );
  }

  if (phase === 'submitting') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0f172a] text-white">
        <Loader2 className="h-8 w-8 animate-spin text-[#84cc16]" aria-hidden />
        <p className="text-sm text-slate-400">Submitting your answers…</p>
      </div>
    );
  }

  if (phase === 'done') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#0f172a] px-4 text-center text-white">
        <CheckCircle className="h-16 w-16 text-[#84cc16]" aria-hidden />
        <div>
          <h1 className="text-2xl font-bold">Session complete</h1>
          <p className="mt-2 text-slate-400">{finalMsg}</p>
        </div>
        <button
          type="button"
          onClick={() => router.push('/dashboard/individual/jobs')}
          className="rounded-xl bg-[#84cc16] px-6 py-3 text-sm font-semibold text-white hover:bg-[#65a30d]"
        >
          Back to job board
        </button>
      </div>
    );
  }

  if (phase === 'forfeited') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#0f172a] px-4 text-center text-white">
        <AlertTriangle className="h-16 w-16 text-amber-400" aria-hidden />
        <div>
          <h1 className="text-2xl font-bold">Session forfeited</h1>
          <p className="mt-2 text-slate-400">{finalMsg}</p>
        </div>
        <button
          type="button"
          onClick={() => router.push('/dashboard/individual/jobs')}
          className="rounded-xl border border-slate-600 px-6 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-800"
        >
          Back to job board
        </button>
      </div>
    );
  }

  if (phase === 'error') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[#0f172a] px-4 text-center text-white">
        <AlertTriangle className="h-16 w-16 text-red-400" aria-hidden />
        <div>
          <h1 className="text-2xl font-bold">Error</h1>
          <p className="mt-2 text-slate-400">{loadError ?? 'An unexpected error occurred.'}</p>
        </div>
        <button
          type="button"
          onClick={() => router.push('/dashboard/individual/jobs')}
          className="rounded-xl border border-slate-600 px-6 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-800"
        >
          Return to jobs
        </button>
      </div>
    );
  }

  // ─── Active session UI ─────────────────────────────────────────
  return (
    <div className="flex min-h-screen flex-col bg-[#0f172a] text-white select-none">
      {/* Top bar */}
      <header className="flex items-center justify-between border-b border-slate-800 bg-[#0f172a] px-6 py-4">
        <div className="flex items-center gap-3">
          <Shield className="h-5 w-5 text-[#84cc16]" aria-hidden />
          <span className="text-sm font-semibold text-slate-200">Stage 2 — Verification Round</span>
        </div>

        <div className="flex items-center gap-6">
          {/* Progress */}
          <span className="text-xs text-slate-400">
            Question {currentIdx + 1} / {session?.questions.length ?? 0}
          </span>

          {/* Timer */}
          <div
            className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-bold tabular-nums ${
              timerUrgent
                ? 'bg-red-900/60 text-red-300 ring-1 ring-red-700'
                : 'bg-slate-800 text-slate-200'
            }`}
          >
            <Clock className={`h-4 w-4 ${timerUrgent ? 'animate-pulse' : ''}`} aria-hidden />
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </div>

          {/* Forfeit */}
          <button
            type="button"
            onClick={() => void forfeitSession()}
            className="rounded-lg border border-red-800/60 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-900/30"
          >
            Forfeit
          </button>
        </div>
      </header>

      {/* Progress bar */}
      <div className="h-1 bg-slate-800">
        <div
          className="h-1 bg-[#84cc16] transition-all duration-300"
          style={{
            width: `${(timeLeft / QUESTION_TIME_SECS) * 100}%`,
            backgroundColor: timerUrgent ? '#ef4444' : '#84cc16'
          }}
        />
      </div>

      {/* Question area */}
      <main className="flex flex-1 flex-col items-center justify-start px-4 py-10">
        {currentQuestion && (
          <div className="w-full max-w-2xl space-y-6">
            {/* Question card */}
            <div className="rounded-2xl border border-slate-700 bg-slate-900/60 p-6">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Question {currentIdx + 1}
              </p>
              <p className="text-[17px] leading-relaxed text-slate-100">
                {currentQuestion.questionText}
              </p>
            </div>

            {/* Answer textarea */}
            <div>
              <label
                htmlFor="answer"
                className="mb-2 block text-xs font-medium text-slate-400"
              >
                Your answer — type below and submit when ready
              </label>
              <textarea
                id="answer"
                rows={10}
                value={answers[currentQuestion.id] ?? ''}
                onChange={(e) =>
                  setAnswers((prev) => ({ ...prev, [currentQuestion.id]: e.target.value }))
                }
                disabled={lockedQuestions.has(currentQuestion.id)}
                className="w-full resize-none rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm text-slate-100 outline-none placeholder-slate-600 focus:border-[#84cc16] disabled:opacity-50"
                placeholder="Write your answer here…"
                autoFocus
                spellCheck={false}
              />
              <p className="mt-1 text-right text-xs text-slate-600">
                {(answers[currentQuestion.id] ?? '').length} characters
              </p>
            </div>

            {/* Actions */}
            <div className="flex gap-3">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleSaveAndNext()}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#84cc16] py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#65a30d] disabled:opacity-50"
              >
                {actionBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : (
                  <>
                    {currentIdx < (session?.questions.length ?? 0) - 1
                      ? 'Save & next question'
                      : 'Save & finish session'}
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleSkip()}
                title="Skip this question (answer saved as blank)"
                className="flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-3 text-xs font-semibold text-slate-400 hover:border-slate-600 hover:text-slate-200 disabled:opacity-50"
              >
                <SkipForward className="h-4 w-4" aria-hidden />
                Skip
              </button>
            </div>

            {/* Violation warning banner */}
            <p className="text-center text-xs text-slate-600">
              Switching tabs, copying, or leaving this page logs a proctoring event visible to the employer.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
