'use client';

import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  Keyboard,
  Loader2,
  Mic,
  Shield,
  SkipForward,
  Volume2
} from 'lucide-react';
import { ApiClientError, apiRequest } from '@/lib/api-client';
import { useAuth } from '@/providers/AuthProvider';
import { LogoMark } from '@/components/brand/Logo';
import {
  getSpeechHealth,
  openMicrophone,
  speak,
  startRecording,
  transcribeBlob,
  type Recording,
  type SpeakHandle,
  type SpeechHealth
} from '@/lib/speech';

const QUESTION_TIME_SECS = 5 * 60; // 5 minutes per question (covers the follow-up too)
const METER_BARS = 28;
const MIN_SECS_FOR_FOLLOW_UP = 60;

type Stage2Question = { id: string; order: number; questionText: string };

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

/** UI event → the names the API accepts. */
const API_EVENT: Record<ProctoringEventType, string> = {
  TAB_SWITCH: 'TAB_SWITCH',
  WINDOW_BLUR: 'WINDOW_BLUR',
  COPY_ATTEMPT: 'COPY_PASTE_DETECTED',
  PASTE_ATTEMPT: 'COPY_PASTE_DETECTED',
  CURSOR_EXIT: 'CURSOR_LEFT',
  FULLSCREEN_EXIT: 'FULLSCREEN_EXIT',
  RIGHT_CLICK: 'CONTEXT_MENU'
};

type Phase = 'precheck' | 'starting' | 'active' | 'submitting' | 'done' | 'forfeited' | 'error';
type Mode = 'voice' | 'text';
type VState = 'idle' | 'speaking' | 'listening' | 'transcribing' | 'thinking';
type Turn = { who: 'you' | 'interviewer'; text: string };
type MicState = 'unknown' | 'testing' | 'ok' | 'denied';

export default function Stage2InterviewPage() {
  const params = useParams();
  const router = useRouter();
  const evaluationId = String(params.evaluationId ?? '');
  const { token } = useAuth();

  const [phase, setPhaseState] = useState<Phase>('precheck');
  const [mode, setMode] = useState<Mode>('voice');
  const [session, setSession] = useState<SessionData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [finalMsg, setFinalMsg] = useState('');

  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME_SECS);

  const [health, setHealth] = useState<SpeechHealth | null | undefined>(undefined);
  const [micState, setMicState] = useState<MicState>('unknown');
  const [vstate, setVstate] = useState<VState>('idle');
  const [heard, setHeard] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [levels, setLevels] = useState<number[]>(() => Array(METER_BARS).fill(0));
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  // Refs hold what async code needs to read *now* (state would be stale inside long-running flows).
  const phaseRef = useRef<Phase>('precheck');
  const tokenRef = useRef<string | null>(null);
  const sessionRef = useRef<SessionData | null>(null);
  const idxRef = useRef(0);
  const timeLeftRef = useRef(QUESTION_TIME_SECS);
  const answersRef = useRef<Record<string, string>>({});
  const lockedRef = useRef<Set<string>>(new Set());
  const runRef = useRef(0);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<Recording | null>(null);
  const speakRef = useRef<SpeakHandle | null>(null);
  const finishRef = useRef<(() => void) | null>(null);
  const questionStartRef = useRef(Date.now());
  const proctorQueue = useRef<ProctoringEventType[]>([]);
  const sendingProctor = useRef(false);

  phaseRef.current = phase;
  tokenRef.current = token;
  idxRef.current = currentIdx;
  timeLeftRef.current = timeLeft;

  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };

  const question = session?.questions[currentIdx];
  const pushLevel = useCallback((l: number) => setLevels((prev) => [...prev.slice(1), l]), []);

  // ─── Pre-check: speech engine + microphone ─────────────────────
  useEffect(() => {
    let live = true;
    void getSpeechHealth().then((h) => {
      if (!live) return;
      setHealth(h);
      const ok = Boolean(h?.stt.ready && h?.tts.ready);
      setMode(ok ? 'voice' : 'text');
    });
    return () => {
      live = false;
    };
  }, []);

  // While the service is still loading its models, poll until ready.
  useEffect(() => {
    if (phase !== 'precheck' || (health?.stt.ready && health?.tts.ready)) return;
    const t = window.setInterval(() => {
      void getSpeechHealth().then((h) => setHealth(h));
    }, 3000);
    return () => window.clearInterval(t);
  }, [phase, health]);

  const testMic = async () => {
    setMicState('testing');
    try {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      const stream = await openMicrophone();
      streamRef.current = stream;
      setMicState('ok');
      // Brief level preview so the candidate can see the mic is live.
      const preview = startRecording(stream, { onLevel: pushLevel, silenceMs: 99_999, maxMs: 6000 });
      window.setTimeout(() => void preview.stop(), 6000);
    } catch {
      setMicState('denied');
    }
  };

  const voiceReady = Boolean(health?.stt.ready && health?.tts.ready);
  const canBegin = mode === 'text' || (voiceReady && micState === 'ok');

  // ─── Begin: this click is the user gesture that unlocks fullscreen and audio ───
  const begin = () => {
    if (!tokenRef.current || !canBegin || phaseRef.current !== 'precheck') return;
    void document.documentElement.requestFullscreen?.().catch(() => undefined);
    setPhase('starting');
    void (async () => {
      try {
        const res = await apiRequest<{ session: SessionData }>(
          `/api/job-evaluations/${evaluationId}/stage2/start`,
          { method: 'POST', token: tokenRef.current }
        );
        sessionRef.current = res.data.session;
        setSession(res.data.session);
        questionStartRef.current = Date.now();
        setTimeLeft(QUESTION_TIME_SECS);
        setPhase('active');
      } catch (e) {
        setLoadError(e instanceof ApiClientError ? e.message : 'Failed to start session');
        setPhase('error');
      }
    })();
  };

  // ─── Per-question countdown ────────────────────────────────────
  useEffect(() => {
    if (phase !== 'active') return;
    questionStartRef.current = Date.now();
    setTimeLeft(QUESTION_TIME_SECS);
    const id = window.setInterval(() => {
      const left = QUESTION_TIME_SECS - Math.floor((Date.now() - questionStartRef.current) / 1000);
      setTimeLeft(Math.max(0, left));
      if (left <= 0) {
        window.clearInterval(id);
        void onTimeUp();
      }
    }, 500);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIdx, phase]);

  const onTimeUp = async () => {
    const q = sessionRef.current?.questions[idxRef.current];
    if (!q) return;
    cancelFlow();
    await finalizeQuestion(q.id);
  };

  // ─── Locking answers and moving on ─────────────────────────────
  const finalizeQuestion = async (qid: string) => {
    if (lockedRef.current.has(qid)) return;
    lockedRef.current.add(qid);
    cancelFlow();

    const text = (answersRef.current[qid] ?? '').trim();
    const skipped = text.length === 0;
    const timeSpentSeconds = Math.min(
      3600,
      Math.max(0, Math.round((Date.now() - questionStartRef.current) / 1000))
    );
    try {
      await apiRequest(`/api/job-evaluations/${evaluationId}/stage2/questions/${qid}/answer`, {
        method: 'PUT',
        token: tokenRef.current,
        body: { answerText: skipped ? null : text, skipped, timeSpentSeconds }
      });
    } catch {
      // best effort: the server also locks any unanswered question as skipped on completion
    }
    advance();
  };

  const advance = () => {
    const s = sessionRef.current;
    if (!s) return;
    setTyped('');
    setTurns([]);
    setNotice(null);
    if (idxRef.current < s.questions.length - 1) {
      setCurrentIdx((i) => i + 1);
    } else {
      void completeSession();
    }
  };

  const completeSession = async () => {
    cancelFlow();
    stopMic();
    setPhase('submitting');
    try {
      await apiRequest(`/api/job-evaluations/${evaluationId}/stage2/complete`, {
        method: 'POST',
        token: tokenRef.current
      });
      setFinalMsg('Your answers have been submitted for scoring. The employer will see your result shortly.');
      exitFullscreen();
      setPhase('done');
    } catch (e) {
      setFinalMsg(e instanceof ApiClientError ? e.message : 'Failed to complete session');
      setPhase('error');
    }
  };

  const forfeitSession = async () => {
    cancelFlow();
    stopMic();
    setPhase('submitting');
    try {
      await apiRequest(`/api/job-evaluations/${evaluationId}/stage2/forfeit`, {
        method: 'POST',
        token: tokenRef.current
      });
      setFinalMsg('You have forfeited the session. Contact the employer if this was a mistake.');
    } catch {
      /* the page still ends */
    }
    exitFullscreen();
    setPhase('forfeited');
  };

  const exitFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  };

  const stopMic = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  // ─── Voice interview flow ──────────────────────────────────────
  const cancelFlow = () => {
    runRef.current++;
    speakRef.current?.cancel();
    speakRef.current = null;
    finishRef.current = null;
    const rec = recRef.current;
    recRef.current = null;
    if (rec) void rec.stop();
    setVstate('idle');
  };

  const say = async (text: string, alive: () => boolean) => {
    if (!alive()) return;
    setVstate('speaking');
    const h = speak(text);
    speakRef.current = h;
    await h.done;
    if (speakRef.current === h) speakRef.current = null;
  };

  /** Record until the candidate stops talking (or presses Done), then transcribe. Returns '' if nothing was said. */
  const listen = async (alive: () => boolean): Promise<string> => {
    for (let attempt = 0; attempt < 2; attempt++) {
      setVstate('listening');
      setHeard(false);
      const text = await new Promise<string>((resolve, reject) => {
        const stream = streamRef.current;
        if (!stream) return reject(new Error('Microphone is not available'));

        let finished = false;
        const rec = startRecording(stream, {
          onLevel: pushLevel,
          onSpeech: () => setHeard(true),
          onSilence: () => finish()
        });
        recRef.current = rec;

        const finish = () => {
          if (finished) return;
          finished = true;
          finishRef.current = null;
          void (async () => {
            try {
              const blob = await rec.stop();
              if (recRef.current === rec) recRef.current = null;
              if (!alive()) return resolve('');
              if (!rec.heardSpeech() && blob.size < 4000) return resolve('');
              setVstate('transcribing');
              const r = await transcribeBlob(blob);
              resolve(r.text);
            } catch (e) {
              reject(e);
            }
          })();
        };
        finishRef.current = finish;
      });
      if (!alive()) return '';
      if (text) {
        setTurns((t) => [...t, { who: 'you', text }]);
        return text;
      }
      if (attempt === 0) {
        setNotice("I didn't catch that.");
        await say("Sorry, I didn't catch that. Could you say it again?", alive);
        if (!alive()) return '';
        setNotice(null);
      }
    }
    return '';
  };

  const askFollowUp = async (qid: string, answerText: string): Promise<string | null> => {
    try {
      const r = await apiRequest<{ followUp: string | null }>(
        `/api/job-evaluations/${evaluationId}/stage2/questions/${qid}/follow-up`,
        { method: 'POST', token: tokenRef.current, body: { answerText }, timeoutMs: 25_000 }
      );
      return r.data.followUp;
    } catch {
      return null;
    }
  };

  const runVoiceQuestion = async (q: Stage2Question) => {
    const my = ++runRef.current;
    const alive = () => runRef.current === my && phaseRef.current === 'active';
    setTurns([]);
    setNotice(null);
    try {
      await say(q.questionText, alive);
      if (!alive()) return;

      let composed = await listen(alive);
      if (!alive()) return;

      if (composed) {
        answersRef.current[q.id] = composed;
        if (timeLeftRef.current > MIN_SECS_FOR_FOLLOW_UP) {
          setVstate('thinking');
          const fu = await askFollowUp(q.id, composed);
          if (!alive()) return;
          if (fu) {
            setTurns((t) => [...t, { who: 'interviewer', text: fu }]);
            await say(fu, alive);
            if (!alive()) return;
            const second = await listen(alive);
            if (!alive()) return;
            composed = `${composed}\n\n[Interviewer follow-up] ${fu}\n[Candidate] ${second || '(no answer)'}`;
            answersRef.current[q.id] = composed;
          }
        }
      }
      if (!alive()) return;
      await finalizeQuestion(q.id);
    } catch {
      if (!alive()) return;
      // The speech engine or microphone failed mid-interview: hand over to typing, keeping what we have.
      setNotice('Voice stopped working, so please type your answer instead.');
      setTyped(answersRef.current[q.id] ?? '');
      setMode('text');
      setVstate('idle');
    }
  };

  useEffect(() => {
    if (phase !== 'active' || mode !== 'voice' || !session) return;
    const q = session.questions[currentIdx];
    if (!q) return;
    void runVoiceQuestion(q);
    return () => cancelFlow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, mode, session, currentIdx]);

  // Lively meter while the interviewer speaks (we have no audio level for TTS playback).
  useEffect(() => {
    if (vstate !== 'speaking') return;
    const id = window.setInterval(() => pushLevel(0.18 + Math.random() * 0.45), 90);
    return () => window.clearInterval(id);
  }, [vstate, pushLevel]);

  useEffect(() => {
    if (vstate === 'thinking' || vstate === 'transcribing' || vstate === 'idle') {
      setLevels(Array(METER_BARS).fill(0));
    }
  }, [vstate]);

  // ─── Text-mode handlers ────────────────────────────────────────
  const submitTyped = async () => {
    if (!question || busy) return;
    setBusy(true);
    answersRef.current[question.id] = typed;
    await finalizeQuestion(question.id);
    setBusy(false);
  };

  const skipQuestion = async () => {
    if (!question || busy) return;
    setBusy(true);
    await finalizeQuestion(question.id);
    setBusy(false);
  };

  const switchToTyping = () => {
    if (!question) return;
    cancelFlow();
    setTyped(answersRef.current[question.id] ?? '');
    setMode('text');
  };

  // ─── Proctoring ────────────────────────────────────────────────
  const sendProctoringEvents = useCallback(async () => {
    if (sendingProctor.current) return;
    sendingProctor.current = true;
    try {
      // Drain until empty: events queued while a request is in flight must not be left behind.
      while (proctorQueue.current.length > 0) {
        const e = proctorQueue.current.shift()!;
        try {
          await apiRequest(`/api/job-evaluations/${evaluationId}/proctoring-events`, {
            method: 'POST',
            token: tokenRef.current,
            body: { type: API_EVENT[e], occurredAt: new Date().toISOString() }
          });
        } catch {
          /* integrity logging must never break the interview; drop this one and keep going */
        }
      }
    } finally {
      sendingProctor.current = false;
    }
  }, [evaluationId]);

  const logEvent = useCallback(
    (type: ProctoringEventType) => {
      if (phaseRef.current !== 'active') return;
      proctorQueue.current.push(type);
      void sendProctoringEvents();
    },
    [sendProctoringEvents]
  );

  useEffect(() => {
    if (phase !== 'active') return;

    const onVisibility = () => document.hidden && logEvent('TAB_SWITCH');
    const onBlur = () => logEvent('WINDOW_BLUR');
    const onCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      logEvent('COPY_ATTEMPT');
    };
    const onPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      logEvent('PASTE_ATTEMPT');
    };
    const onContext = (e: MouseEvent) => {
      e.preventDefault();
      logEvent('RIGHT_CLICK');
    };
    const onLeave = () => logEvent('CURSOR_EXIT');
    const onFullscreen = () => {
      if (!document.fullscreenElement) logEvent('FULLSCREEN_EXIT');
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    document.addEventListener('copy', onCopy);
    document.addEventListener('paste', onPaste);
    document.addEventListener('contextmenu', onContext);
    document.documentElement.addEventListener('mouseleave', onLeave);
    document.addEventListener('fullscreenchange', onFullscreen);
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = 'Leaving this page will forfeit your interview.';
      return e.returnValue;
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('contextmenu', onContext);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      document.removeEventListener('fullscreenchange', onFullscreen);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [phase, logEvent]);

  // Release the microphone when leaving the page.
  useEffect(() => () => {
    cancelFlow();
    stopMic();
  }, []);

  // ─── Render ────────────────────────────────────────────────────
  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const urgent = timeLeft <= 60;

  if (phase === 'starting' || phase === 'submitting') {
    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-signal" aria-hidden />
          <p className="text-[15px] text-white/70">
            {phase === 'starting' ? 'Starting your interview…' : 'Submitting your answers…'}
          </p>
        </div>
      </Shell>
    );
  }

  if (phase === 'done' || phase === 'forfeited' || phase === 'error') {
    const cfg = {
      done: { icon: <CheckCircle className="h-14 w-14 text-signal" />, title: 'Interview complete', msg: finalMsg },
      forfeited: { icon: <AlertTriangle className="h-14 w-14 text-amber-400" />, title: 'Session forfeited', msg: finalMsg },
      error: { icon: <AlertTriangle className="h-14 w-14 text-red-400" />, title: 'Something went wrong', msg: loadError ?? finalMsg ?? 'An unexpected error occurred.' }
    }[phase];
    return (
      <Shell>
        <div className="flex max-w-md flex-col items-center gap-5 text-center">
          {cfg.icon}
          <div>
            <h1 className="font-display text-[34px] leading-tight text-white">{cfg.title}</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-white/65">{cfg.msg}</p>
          </div>
          <button type="button" onClick={() => router.push('/dashboard/individual')} className="btn-primary">
            Back to dashboard
          </button>
        </div>
      </Shell>
    );
  }

  if (phase === 'precheck') {
    return (
      <Shell>
        <div className="w-full max-w-xl rounded-2xl bg-white p-8 text-ink shadow-2xl">
          <div className="flex items-center gap-3">
            <LogoMark className="h-8 w-8" />
            <div>
              <p className="text-[13px] font-medium text-ink-3">Verification interview</p>
              <h1 className="font-display text-[26px] leading-tight">Before you begin</h1>
            </div>
          </div>

          <ul className="mt-6 space-y-3">
            <CheckRow
              ok={voiceReady}
              pending={health === undefined || (health !== null && !voiceReady)}
              title="Speech engine"
              detail={
                health === undefined
                  ? 'Checking…'
                  : health === null
                    ? 'Not running. You can still take the interview by typing.'
                    : voiceReady
                      ? `Local Whisper on ${health.stt.device ?? 'cpu'}, Piper voice. Audio stays on this computer.`
                      : 'Loading models…'
              }
            />
            <CheckRow
              ok={micState === 'ok'}
              pending={micState === 'testing'}
              title="Microphone"
              detail={
                micState === 'ok'
                  ? 'Working. Say a few words and watch the meter.'
                  : micState === 'denied'
                    ? 'Access was blocked. Allow the microphone in the address bar, or type instead.'
                    : 'Needed for the voice interview.'
              }
              action={
                mode === 'voice' && micState !== 'ok' ? (
                  <button type="button" onClick={() => void testMic()} className="btn-ghost !px-3 !py-1.5 !text-[13px]">
                    <Mic className="h-3.5 w-3.5" aria-hidden />
                    Test microphone
                  </button>
                ) : null
              }
            />
          </ul>

          {mode === 'voice' && micState === 'ok' && (
            <div className="mt-4 rounded-lg bg-paper p-4">
              <Meter levels={levels} active />
            </div>
          )}

          <div className="mt-6">
            <p className="text-[13px] font-medium text-ink-3">How would you like to answer?</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <ModeButton active={mode === 'voice'} disabled={!voiceReady} onClick={() => setMode('voice')} icon={<Mic className="h-4 w-4" />} label="Voice" sub="Speak your answers" />
              <ModeButton active={mode === 'text'} onClick={() => setMode('text')} icon={<Keyboard className="h-4 w-4" />} label="Typing" sub="Type your answers" />
            </div>
          </div>

          <div className="mt-6 rounded-lg border border-line p-4 text-[13.5px] leading-relaxed text-ink-2">
            <p className="flex items-center gap-2 font-semibold text-ink">
              <Shield className="h-4 w-4" aria-hidden /> This session is proctored
            </p>
            <p className="mt-1">
              5 minutes per question. It starts the moment you click Begin and goes fullscreen. Switching tabs, leaving
              the window, copying or pasting is logged and visible to the employer. Closing the page forfeits your single
              attempt.
            </p>
          </div>

          <button type="button" disabled={!canBegin} onClick={begin} className="btn-primary mt-6 w-full !py-3 !text-[15px]">
            Begin interview
          </button>
          {!canBegin && mode === 'voice' && (
            <p className="mt-2 text-center text-[12.5px] text-ink-4">Test your microphone first, or choose Typing.</p>
          )}
        </div>
      </Shell>
    );
  }

  // ─── Active ────────────────────────────────────────────────────
  const total = session?.questions.length ?? 0;
  const status: Record<VState, string> = {
    idle: 'Ready',
    speaking: 'Interviewer is speaking…',
    listening: heard ? 'Listening… pause when you are finished' : 'Listening… go ahead',
    transcribing: 'Transcribing your answer…',
    thinking: 'Interviewer is thinking…'
  };

  return (
    <div className="flex min-h-screen select-none flex-col bg-ink text-white">
      <header className="flex items-center justify-between border-b border-white/10 px-6 py-4">
        <div className="flex items-center gap-3">
          <LogoMark tone="dark" className="h-6 w-6" />
          <span className="text-[14px] font-semibold text-white/90">Verification interview</span>
        </div>
        <div className="flex items-center gap-5">
          <span className="text-[13px] text-white/55">
            Question {currentIdx + 1} of {total}
          </span>
          <div
            className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-[14px] font-semibold tabular-nums ${
              urgent ? 'bg-red-500/20 text-red-300 ring-1 ring-red-400/40' : 'bg-white/[0.07] text-white/90'
            }`}
          >
            <Clock className={`h-4 w-4 ${urgent ? 'animate-pulse' : ''}`} aria-hidden />
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </div>
          <button
            type="button"
            onClick={() => void forfeitSession()}
            className="rounded-lg border border-red-400/40 px-3 py-1.5 text-[13px] font-medium text-red-300 hover:bg-red-500/10"
          >
            Forfeit
          </button>
        </div>
      </header>

      <div className="flex gap-1 px-6 pt-4" aria-hidden>
        {Array.from({ length: total }).map((_, i) => (
          <span key={i} className={`h-1 flex-1 rounded-full ${i < currentIdx ? 'bg-signal' : i === currentIdx ? 'bg-signal/60' : 'bg-white/10'}`} />
        ))}
      </div>

      <main className="mx-auto grid w-full max-w-[1100px] flex-1 gap-8 px-6 py-10 lg:grid-cols-[1fr_320px]">
        <section className="min-w-0">
          <p className="text-[13px] font-medium text-signal">Question {currentIdx + 1}</p>
          <h1 className="mt-3 font-display text-[clamp(1.6rem,3vw,2.3rem)] leading-[1.2] text-white">
            {question?.questionText}
          </h1>

          {mode === 'voice' ? (
            <div className="mt-8" aria-live="polite">
              {turns.length === 0 ? (
                <p className="text-[14.5px] text-white/45">Your answer will appear here as you speak.</p>
              ) : (
                <ul className="space-y-3">
                  {turns.map((t, i) => (
                    <li
                      key={i}
                      className={`rounded-xl px-4 py-3 text-[15px] leading-relaxed ${
                        t.who === 'you' ? 'bg-white/[0.07] text-white/90' : 'border border-signal/40 text-signal'
                      }`}
                    >
                      <span className="mb-1 block text-[12px] font-medium text-white/45">
                        {t.who === 'you' ? 'You' : 'Interviewer follow-up'}
                      </span>
                      {t.text}
                    </li>
                  ))}
                </ul>
              )}
              {notice && <p className="mt-4 text-[14px] text-amber-300">{notice}</p>}
            </div>
          ) : (
            <div className="mt-8">
              {notice && <p className="mb-3 text-[14px] text-amber-300">{notice}</p>}
              <label htmlFor="answer" className="mb-2 block text-[13px] font-medium text-white/55">
                Your answer
              </label>
              <textarea
                id="answer"
                rows={10}
                value={typed}
                onChange={(e) => {
                  setTyped(e.target.value);
                  if (question) answersRef.current[question.id] = e.target.value;
                }}
                className="w-full resize-none rounded-xl border border-white/15 bg-white/[0.06] px-4 py-3 text-[15px] text-white outline-none placeholder:text-white/30 focus:border-signal"
                placeholder="Write your answer here…"
                // The candidate just chose to type and is on a timer, so focus goes straight to the answer box.
                // eslint-disable-next-line jsx-a11y/no-autofocus
                autoFocus
                spellCheck={false}
              />
              <p className="mt-1 text-right text-[12px] text-white/40">{typed.length} characters</p>
              <div className="mt-4 flex gap-3">
                <button type="button" disabled={busy} onClick={() => void submitTyped()} className="btn-primary flex-1 !py-3">
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : currentIdx < total - 1 ? 'Save and next question' : 'Save and finish'}
                </button>
                <button type="button" disabled={busy} onClick={() => void skipQuestion()} className="btn border border-white/15 text-white/70 hover:bg-white/10">
                  <SkipForward className="h-4 w-4" aria-hidden />
                  Skip
                </button>
              </div>
            </div>
          )}
        </section>

        {mode === 'voice' && (
          <aside className="h-fit rounded-2xl bg-white/[0.05] p-6 ring-1 ring-white/10">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-signal">
                <LogoMark tone="signal" halo="#C6F135" className="h-6 w-6" />
              </span>
              <div>
                <p className="text-[15px] font-semibold text-white">Interviewer</p>
                <p className="text-[12.5px] text-white/50">AI · local voice</p>
              </div>
            </div>

            <div className="mt-6 rounded-xl bg-black/25 p-4">
              <Meter levels={levels} active={vstate === 'listening' || vstate === 'speaking'} />
            </div>

            <p className="mt-4 flex items-center gap-2 text-[14px] text-white/80" aria-live="polite">
              {vstate === 'speaking' && <Volume2 className="h-4 w-4 text-signal" aria-hidden />}
              {vstate === 'listening' && <Mic className="h-4 w-4 text-signal" aria-hidden />}
              {(vstate === 'transcribing' || vstate === 'thinking') && <Loader2 className="h-4 w-4 animate-spin text-signal" aria-hidden />}
              {status[vstate]}
            </p>

            <div className="mt-6 space-y-2">
              <button
                type="button"
                disabled={vstate !== 'listening'}
                onClick={() => finishRef.current?.()}
                className="btn-primary w-full disabled:!opacity-30"
              >
                I&apos;m done answering
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => void skipQuestion()} className="btn border border-white/15 !px-3 text-[13px] text-white/70 hover:bg-white/10">
                  <SkipForward className="h-3.5 w-3.5" aria-hidden />
                  Skip
                </button>
                <button type="button" onClick={switchToTyping} className="btn border border-white/15 !px-3 text-[13px] text-white/70 hover:bg-white/10">
                  <Keyboard className="h-3.5 w-3.5" aria-hidden />
                  Type instead
                </button>
              </div>
            </div>
          </aside>
        )}
      </main>

      <p className="pb-5 text-center text-[12.5px] text-white/35">
        Switching tabs, copying, or leaving this page is logged and visible to the employer.
      </p>
    </div>
  );
}

// ─── Small presentational pieces ─────────────────────────────────

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen items-center justify-center bg-ink px-4 py-10 text-white">{children}</div>;
}

function Meter({ levels, active }: { levels: number[]; active: boolean }) {
  return (
    <div className="flex h-12 items-center justify-center gap-[3px]" role="presentation">
      {levels.map((l, i) => (
        <span
          key={i}
          className={`w-[5px] rounded-full transition-[height] duration-75 ${active ? 'bg-signal' : 'bg-white/20'}`}
          style={{ height: `${Math.max(8, Math.min(100, l * 100))}%` }}
        />
      ))}
    </div>
  );
}

function CheckRow({
  ok,
  pending,
  title,
  detail,
  action
}: {
  ok: boolean;
  pending: boolean;
  title: string;
  detail: string;
  action?: React.ReactNode;
}) {
  return (
    <li className="flex items-start justify-between gap-4 rounded-lg border border-line p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5">
          {ok ? (
            <CheckCircle className="h-5 w-5 text-moss-2" aria-hidden />
          ) : pending ? (
            <Loader2 className="h-5 w-5 animate-spin text-ink-4" aria-hidden />
          ) : (
            <AlertTriangle className="h-5 w-5 text-amber-600" aria-hidden />
          )}
        </span>
        <div>
          <p className="text-[14.5px] font-semibold text-ink">{title}</p>
          <p className="mt-0.5 text-[13.5px] leading-relaxed text-ink-3">{detail}</p>
        </div>
      </div>
      {action}
    </li>
  );
}

function ModeButton({
  active,
  disabled,
  onClick,
  icon,
  label,
  sub
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  sub: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex items-center gap-3 rounded-lg border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
        active ? 'border-ink bg-paper ring-1 ring-ink' : 'border-line hover:bg-paper'
      }`}
    >
      <span className={active ? 'text-ink' : 'text-ink-3'}>{icon}</span>
      <span>
        <span className="block text-[14px] font-semibold text-ink">{label}</span>
        <span className="block text-[12.5px] text-ink-3">{sub}</span>
      </span>
    </button>
  );
}
