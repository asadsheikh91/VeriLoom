"""
Veriloom speech service: local speech-to-text (faster-whisper) and text-to-speech (Piper).

  POST /transcribe   multipart audio file  -> {"text", "ms", "audio_seconds"}
  POST /speak        {"text": "..."}       -> audio/wav
  GET  /health                             -> readiness of both engines

Everything runs on this machine: no audio leaves it and there is no per-minute cost.
Configuration (environment variables):
  STT_MODEL    faster-whisper model name or path        (default: small)
  STT_DEVICE   auto | cuda | cpu                        (default: auto, falls back to cpu if CUDA libs are missing)
  PIPER_VOICE  path to a Piper .onnx voice              (default: ./voices/en_US-lessac-medium.onnx)
  SPEECH_PORT  port to listen on                        (default: 8765)
"""
from __future__ import annotations

import io
import os
import sys
import tempfile
import threading
import time
import wave
from collections import OrderedDict
from pathlib import Path

import uvicorn
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from pydantic import BaseModel, Field

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from models import enable_cuda_dlls, resolve_whisper_model  # noqa: E402

enable_cuda_dlls()  # must run before faster_whisper/ctranslate2 are imported

STT_MODEL = os.getenv("STT_MODEL", "small")
STT_DEVICE = os.getenv("STT_DEVICE", "auto")
VOICE_PATH = Path(os.getenv("PIPER_VOICE", str(HERE / "voices" / "en_US-lessac-medium.onnx")))
PORT = int(os.getenv("SPEECH_PORT", "8765"))

# Biases recognition toward the vocabulary of a technical interview.
STT_PROMPT = (
    "A software engineering interview. Terms: API, endpoint, JSON, TypeScript, JavaScript, React, "
    "cache, caching, retry, exponential backoff, rate limit, timeout, async, await, promise, schema, "
    "validation, unit test, mock, fetch, HTTP, status code, geocoding, pagination."
)
MAX_UPLOAD_BYTES = 25 * 1024 * 1024
MAX_SPEAK_CHARS = 1500

app = FastAPI(title="Veriloom speech service")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

# ─── State ──────────────────────────────────────────────────────

_whisper = None
_whisper_info: dict = {"ready": False, "model": STT_MODEL, "device": None, "compute": None, "error": None}
_voice = None
_voice_info: dict = {"ready": False, "voice": VOICE_PATH.name, "error": None}
_tts_cache: "OrderedDict[str, bytes]" = OrderedDict()
_stt_lock = threading.Lock()  # one transcription at a time keeps latency predictable on a laptop GPU/CPU


def _load_whisper() -> None:
    global _whisper
    from faster_whisper import WhisperModel

    model_ref = resolve_whisper_model(STT_MODEL)  # a local folder when the weights are already cached

    def attempt(device: str, compute: str):
        model = WhisperModel(model_ref, device=device, compute_type=compute)
        # Warm up (also proves the device actually works, e.g. that CUDA DLLs are present).
        silence = io.BytesIO()
        with wave.open(silence, "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(16000)
            w.writeframes(b"\x00\x00" * 16000)
        silence.seek(0)
        list(model.transcribe(silence, language="en")[0])
        return model

    plans = []
    if STT_DEVICE in ("auto", "cuda"):
        plans.append(("cuda", "float16"))
    if STT_DEVICE in ("auto", "cpu"):
        plans.append(("cpu", "int8"))

    last_err = None
    for device, compute in plans:
        try:
            t0 = time.time()
            _whisper = attempt(device, compute)
            _whisper_info.update(ready=True, device=device, compute=compute, error=None, load_seconds=round(time.time() - t0, 1))
            print(f"[stt] {STT_MODEL} ready on {device}/{compute} in {_whisper_info['load_seconds']}s", flush=True)
            return
        except Exception as e:  # noqa: BLE001 - we want to fall through to the next plan
            last_err = f"{device}: {e}"
            print(f"[stt] {device} unavailable: {e}", flush=True)
    _whisper_info.update(ready=False, error=last_err)


def _load_voice() -> None:
    global _voice
    try:
        from piper import PiperVoice

        if not VOICE_PATH.exists():
            raise FileNotFoundError(f"Piper voice not found at {VOICE_PATH}. Set PIPER_VOICE or place it in services/speech/voices/")
        _voice = PiperVoice.load(str(VOICE_PATH))
        _voice_info.update(ready=True, error=None)
        print(f"[tts] voice {VOICE_PATH.name} ready", flush=True)
    except Exception as e:  # noqa: BLE001
        _voice_info.update(ready=False, error=str(e))
        print(f"[tts] unavailable: {e}", flush=True)


@app.on_event("startup")
def _startup() -> None:
    threading.Thread(target=_load_whisper, daemon=True).start()
    threading.Thread(target=_load_voice, daemon=True).start()


# ─── Routes ─────────────────────────────────────────────────────


@app.get("/health")
def health() -> dict:
    return {"stt": _whisper_info, "tts": _voice_info}


@app.post("/transcribe")
async def transcribe(file: UploadFile = File(...)) -> dict:
    if not _whisper_info["ready"]:
        raise HTTPException(503, f"Speech-to-text is not ready: {_whisper_info['error'] or 'still loading'}")
    data = await file.read()
    if not data:
        raise HTTPException(400, "Empty audio upload")
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Audio upload too large")

    suffix = Path(file.filename or "audio.webm").suffix or ".webm"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(data)
        path = tmp.name
    try:
        t0 = time.time()
        with _stt_lock:
            segments, info = _whisper.transcribe(
                path,
                language="en",
                beam_size=1,
                vad_filter=True,
                vad_parameters={"min_silence_duration_ms": 600},
                initial_prompt=STT_PROMPT,
                condition_on_previous_text=False,
            )
            text = " ".join(s.text.strip() for s in segments).strip()
        return {"text": text, "ms": int((time.time() - t0) * 1000), "audio_seconds": round(info.duration, 2)}
    finally:
        try:
            os.unlink(path)
        except OSError:
            pass


class SpeakBody(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_SPEAK_CHARS)


@app.post("/speak")
def speak(body: SpeakBody) -> Response:
    if not _voice_info["ready"] or _voice is None:
        raise HTTPException(503, f"Text-to-speech is not ready: {_voice_info['error'] or 'still loading'}")
    text = body.text.strip()
    if text in _tts_cache:
        _tts_cache.move_to_end(text)
        return Response(_tts_cache[text], media_type="audio/wav")

    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        if hasattr(_voice, "synthesize_wav"):  # piper-tts >= 1.3
            _voice.synthesize_wav(text, wf)
        else:  # older piper-tts
            _voice.synthesize(text, wf)
    audio = buf.getvalue()

    _tts_cache[text] = audio
    while len(_tts_cache) > 64:
        _tts_cache.popitem(last=False)
    return Response(audio, media_type="audio/wav")


if __name__ == "__main__":
    # 127.0.0.1 only: this service must never be reachable from the network.
    uvicorn.run(app, host="127.0.0.1", port=PORT, log_level="warning")
