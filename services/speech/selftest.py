"""
End-to-end check of the speech stack without a microphone: Piper speaks a sentence, Whisper transcribes it,
and we compare. Run with the service venv:  python services/speech/selftest.py
"""
import io
import os
import sys
import time
import wave
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from models import enable_cuda_dlls, resolve_whisper_model  # noqa: E402

enable_cuda_dlls()

VOICE = Path(os.getenv("PIPER_VOICE", str(HERE / "voices" / "en_US-lessac-medium.onnx")))

SENTENCES = [
    "I cache every response in memory with a ten minute time to live, and I retry failed requests with exponential backoff.",
    "If the geocoding endpoint returns several matches, I rank them by population and let the user pick one.",
]


def words(s: str) -> list[str]:
    return [w.strip(".,!?").lower() for w in s.split()]


def wer(ref: str, hyp: str) -> float:
    r, h = words(ref), words(hyp)
    d = [[0] * (len(h) + 1) for _ in range(len(r) + 1)]
    for i in range(len(r) + 1):
        d[i][0] = i
    for j in range(len(h) + 1):
        d[0][j] = j
    for i in range(1, len(r) + 1):
        for j in range(1, len(h) + 1):
            d[i][j] = min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (r[i - 1] != h[j - 1]))
    return d[len(r)][len(h)] / max(1, len(r))


def main() -> int:
    from piper import PiperVoice
    from faster_whisper import WhisperModel

    print(f"voice: {VOICE}")
    voice = PiperVoice.load(str(VOICE))

    model = None
    for device, compute in (("cuda", "float16"), ("cpu", "int8")):
        try:
            t0 = time.time()
            model = WhisperModel(resolve_whisper_model(os.getenv("STT_MODEL", "small")), device=device, compute_type=compute)
            silence = io.BytesIO()
            with wave.open(silence, "wb") as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(b"\x00\x00" * 16000)
            silence.seek(0)
            list(model.transcribe(silence, language="en")[0])
            print(f"whisper ready on {device}/{compute} (load {time.time() - t0:.1f}s)")
            break
        except Exception as e:
            print(f"whisper {device} unavailable: {str(e)[:120]}")
            model = None
    if model is None:
        print("FAIL: no working whisper device")
        return 1

    worst = 0.0
    for s in SENTENCES:
        buf = io.BytesIO()
        with wave.open(buf, "wb") as wf:
            (voice.synthesize_wav if hasattr(voice, "synthesize_wav") else voice.synthesize)(s, wf)
        buf.seek(0)
        t0 = time.time()
        segs, info = model.transcribe(buf, language="en", beam_size=1, vad_filter=True)
        text = " ".join(x.text.strip() for x in segs)
        ms = int((time.time() - t0) * 1000)
        e = wer(s, text)
        worst = max(worst, e)
        print(f"\n  audio {info.duration:.1f}s -> transcribed in {ms} ms (x{info.duration / max(ms / 1000, 0.001):.1f} realtime)")
        print(f"  said: {s}\n  heard: {text}\n  word error rate: {e:.0%}")

    print("\nPASS" if worst < 0.25 else "\nWARN: high word error rate")
    return 0 if worst < 0.25 else 2


if __name__ == "__main__":
    sys.exit(main())
