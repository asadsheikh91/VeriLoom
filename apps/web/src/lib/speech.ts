/**
 * Browser-side client for the local speech service (see services/speech).
 * All calls are same-origin (`/speech/*`, proxied by Next) so the service never needs CORS or a public port.
 */

export type SpeechHealth = {
  stt: { ready: boolean; device?: string | null; model?: string; error?: string | null };
  tts: { ready: boolean; voice?: string; error?: string | null };
};

const withTimeout = async (url: string, init: RequestInit, ms: number): Promise<Response> => {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
};

/** null when the service is not running. */
export async function getSpeechHealth(): Promise<SpeechHealth | null> {
  try {
    const res = await withTimeout('/speech/health', {}, 2500);
    return res.ok ? ((await res.json()) as SpeechHealth) : null;
  } catch {
    return null;
  }
}

export async function transcribeBlob(blob: Blob): Promise<{ text: string; ms: number }> {
  const form = new FormData();
  form.append('file', blob, 'answer.webm');
  const res = await withTimeout('/speech/transcribe', { method: 'POST', body: form }, 60_000);
  if (!res.ok) throw new Error(`Transcription failed (${res.status})`);
  const json = (await res.json()) as { text: string; ms: number };
  return { text: json.text.trim(), ms: json.ms };
}

// ─── Speaking ───────────────────────────────────────────────────

export type SpeakHandle = { done: Promise<void>; cancel: () => void };

/** Speak with the local Piper voice; fall back to the browser's built-in voice if the service is unavailable. */
export function speak(text: string): SpeakHandle {
  let cancelled = false;
  let audio: HTMLAudioElement | null = null;
  let url: string | null = null;

  const browserFallback = (): Promise<void> =>
    new Promise((resolve) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return resolve();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.02;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      window.speechSynthesis.speak(u);
    });

  const done = (async () => {
    try {
      const res = await withTimeout(
        '/speech/speak',
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) },
        20_000
      );
      if (!res.ok) throw new Error(`speak ${res.status}`);
      if (cancelled) return;
      url = URL.createObjectURL(await res.blob());
      audio = new Audio(url);
      await new Promise<void>((resolve, reject) => {
        audio!.onended = () => resolve();
        audio!.onerror = () => reject(new Error('audio error'));
        audio!.play().catch(reject);
      });
    } catch {
      if (!cancelled) await browserFallback();
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  })();

  return {
    done,
    cancel: () => {
      cancelled = true;
      audio?.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    },
  };
}

// ─── Recording with silence detection ───────────────────────────

export type RecorderOptions = {
  /** Called ~20x per second with the current input level, 0..1. */
  onLevel?: (level: number) => void;
  /** Called once when the candidate starts speaking. */
  onSpeech?: () => void;
  /** Called when speech was heard and then followed by `silenceMs` of quiet. */
  onSilence?: () => void;
  silenceMs?: number;
  /** Hard cap for one recording. */
  maxMs?: number;
};

export type Recording = { stop: () => Promise<Blob>; heardSpeech: () => boolean };

/** Open the microphone. Throws if permission is denied or there is no device. */
export async function openMicrophone(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
}

export function startRecording(stream: MediaStream, opts: RecorderOptions = {}): Recording {
  const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
  const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
  recorder.start(250);

  const ctx = new AudioContext();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  source.connect(analyser);
  const buf = new Float32Array(analyser.fftSize);

  const silenceMs = opts.silenceMs ?? 2200;
  const maxMs = opts.maxMs ?? 150_000;
  const startedAt = performance.now();
  let noiseFloor = 0.008;
  let calibrated = 0;
  let speechMs = 0;
  let quietMs = 0;
  let spoke = false;
  let fired = false;
  let last = performance.now();

  const tick = window.setInterval(() => {
    const now = performance.now();
    const dt = now - last;
    last = now;

    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i]! * buf[i]!;
    const rms = Math.sqrt(sum / buf.length);
    opts.onLevel?.(Math.min(1, rms * 8));

    // First ~0.5 s: learn the room's background noise so the speech threshold adapts to it.
    if (now - startedAt < 500) {
      noiseFloor = (noiseFloor * calibrated + rms) / (calibrated + 1);
      calibrated++;
      return;
    }
    const threshold = Math.max(0.018, noiseFloor * 3);

    if (rms > threshold) {
      speechMs += dt;
      quietMs = 0;
      if (!spoke && speechMs > 250) {
        spoke = true;
        opts.onSpeech?.();
      }
    } else if (spoke) {
      quietMs += dt;
    }

    if (!fired && ((spoke && quietMs >= silenceMs) || now - startedAt >= maxMs)) {
      fired = true;
      opts.onSilence?.();
    }
  }, 50);

  const cleanup = () => {
    window.clearInterval(tick);
    source.disconnect();
    void ctx.close();
  };

  return {
    heardSpeech: () => spoke,
    stop: () =>
      new Promise<Blob>((resolve) => {
        cleanup();
        if (recorder.state === 'inactive') return resolve(new Blob(chunks, { type: mime || 'audio/webm' }));
        recorder.onstop = () => resolve(new Blob(chunks, { type: mime || 'audio/webm' }));
        recorder.stop();
      }),
  };
}
