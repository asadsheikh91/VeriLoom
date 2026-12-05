# Speech service

Local speech-to-text and text-to-speech for the voice interview. Everything runs on your machine.

| Endpoint | Purpose |
|---|---|
| `POST /transcribe` | multipart audio file → `{ text, ms, audio_seconds }` (faster-whisper) |
| `POST /speak` | `{ text }` → `audio/wav` (Piper) |
| `GET /health` | readiness and the device Whisper ended up on |

It binds to `127.0.0.1` only. The web app reaches it through a same-origin Next.js proxy (`/speech/*`), so there is no CORS and no public port.

## Setup

```bash
pnpm speech:setup   # venv in %USERPROFILE%\venvs\veriloom-speech (kept outside the repo)
```

**Piper voice.** Put a voice (`.onnx` and its `.onnx.json`) in `services/speech/voices/`. The default is `en_US-lessac-medium`, downloadable from [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices). Or set `PIPER_VOICE` to a path.

**Whisper model.** Uses `small` by default. If the weights are already in your Hugging Face cache (`~/.cache/huggingface/hub/models--Systran--faster-whisper-small`) they load from disk with no network. Otherwise they download once. Change with `STT_MODEL`.

## GPU (optional, ~15× faster)

Installing the CUDA runtime wheels is enough, no system CUDA toolkit needed:

```bash
%USERPROFILE%\venvs\veriloom-speech\Scripts\python.exe -m pip install nvidia-cublas-cu12 nvidia-cudnn-cu12
```

The service finds them automatically and falls back to CPU if they are missing. On an RTX 3060 laptop GPU a 6-second answer transcribes in about 0.3 s; on CPU (int8) about 1.5 s.

## Known limits

- Dependency pins matter: `huggingface-hub<1` and `av<17` (newer releases break faster-whisper 1.2). See `requirements.txt`.
- The `small` model mishears technical jargon now and then ("Nominatim" → "Nominate M"). The scorer is told to ignore transcription glitches.
- English only.
