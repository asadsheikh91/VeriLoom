<p align="center">
  <img src="docs/media/banner.png" alt="Veriloom. Hire on proof, not claims." width="100%">
</p>

<p align="center">
  A hiring platform that reads the code a candidate actually submitted,<br>
  scores it against the company's rubric, and then interviews them about it, out loud.
</p>

<p align="center">
  <a href="https://github.com/asadsheikh91/VeriLoom/raw/main/docs/media/veriloom-demo.mp4"><b>▶ Full demo with sound (2 min, 8 MB download)</b></a>
  &nbsp;·&nbsp;
  <a href="#run-it-locally">Run it locally</a>
  &nbsp;·&nbsp;
  <a href="#engineering-decisions">Engineering decisions</a>
  &nbsp;·&nbsp;
  <a href="docs/README.md">Docs</a>
</p>

<p align="center">
  <a href="https://github.com/asadsheikh91/VeriLoom/raw/main/docs/media/veriloom-demo.mp4">
    <img src="docs/media/preview.gif" alt="Preview: the AI interviewer asks about the submitted code, follows up, and the hiring manager sees a scored, ranked shortlist." width="100%">
  </a>
  <br>
  <sub>Silent preview. Click it to download the full video with sound.</sub>
</p>

> **About the video.** The candidate is me. The interview answers were scripted after a practice run, and every voice is AI-generated. The rest of the shortlist is seeded sample data, sign-in is switched off, and the footage is edited. The code review, interview questions, transcription and scores are real output from the app. The repository it reviews is public: [weather-dashboard-demo](https://github.com/asadsheikh91/weather-dashboard-demo), with its tests deliberately missing.

---

## Why

A resume says "built REST integrations" or "writes tests". It rarely lets you check.

Veriloom is built around one rule: **score what someone actually submitted, then have them explain it.** A candidate takes a challenge based on a real public API, submits a GitHub repository, and gets questions about that repository, not a generic quiz. The hiring manager receives a number with its reasons attached.

## How it works

```mermaid
flowchart LR
    A["Company posts a<br/>challenge + rubric"] --> B["Candidate submits<br/>a GitHub repo"]
    B --> C["Stage 1<br/>AI reads the code<br/>and scores it"]
    C --> D["Stage 2<br/>Voice interview about<br/>that code"]
    D --> E["Ranked shortlist<br/>with evidence"]
```

| | What happens |
|---|---|
| **Stage 1: the code** | The evaluator reads the README, manifests, source and tests, checks whether the code references the API named in the brief, and marks each rubric item with a written reason. |
| **Stage 2: the interview** | Five questions generated from the submission and the Stage 1 findings, asked by voice. After an answer, the interviewer can ask one probing follow-up. |
| **The result** | Rubric and interview each count for half. The company sees the score, the files that were read, the reason for every mark, and an integrity log. |

## What it looks like

<table>
  <tr>
    <td width="50%"><img src="docs/media/interview.png" alt="Voice interview with an adaptive follow-up question"><br><sub><b>The interview.</b> A question about the candidate's own timeout handling, then a follow-up.</sub></td>
    <td width="50%"><img src="docs/media/dossier.png" alt="Candidate dossier with final score and code evidence"><br><sub><b>The dossier.</b> Score breakdown, integrity status and what the AI read.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/media/rubric.png" alt="Rubric scoring with a written evaluator note"><br><sub><b>A reason for every mark.</b> Half marks on testing, because there are no tests.</sub></td>
    <td width="50%"><img src="docs/media/shortlist.png" alt="Ranked shortlist of candidates"><br><sub><b>The shortlist.</b> Ranked, with integrity flags next to the number.</sub></td>
  </tr>
</table>

## Engineering decisions

**A stranger's repository is untrusted input.** The [repo reader](apps/api/src/modules/repo/github-repo.reader.ts) accepts only github.com URLs, calls only GitHub hosts, and never installs or executes anything. It caps file count, size and request time, and the scoring prompt tells the model to treat file contents as data, never as instructions.

**Silent truncation is a fairness bug.** My first per-file limit was 8 KB. Important code was cut off and good work was scored as missing. The reader now takes up to 24 files and 100,000 characters, allows 30,000 per file, and keeps both the start and the end of anything longer.

**Speech stays on your own hardware.** [faster-whisper and Piper](services/speech/README.md) run in a small local service bound to `127.0.0.1`. No third-party speech API is involved, and only text reaches the language model. On an RTX 3060 laptop GPU, a 12-second answer transcribes in about 0.4 s.

**AI features need a boring failure path.** If generating a follow-up fails, the interview carries on. If the speech service is down, the candidate can type.

**The score is evidence, not a verdict.** The integrity log records tab switches, copy and paste, and focus loss. It informs a human decision; it does not prove anyone cheated.

## Architecture

```mermaid
flowchart TB
    W["Next.js web app"] -->|"/api"| API["Express API"]
    W -->|"/speech"| S["Speech service<br/>faster-whisper + Piper"]
    API --> DB[("PostgreSQL<br/>Prisma + pg-boss jobs")]
    API -->|"read-only"| GH["GitHub"]
    API -->|"text only"| LLM["Claude via OpenRouter"]
```

| Layer | Stack |
|---|---|
| Web | Next.js (App Router), React, TypeScript, Tailwind CSS |
| API | Express, TypeScript, Zod, Prisma |
| Data and jobs | PostgreSQL, pg-boss |
| AI | Claude via OpenRouter by default; Anthropic and OpenAI providers also included |
| Speech | Python, FastAPI, faster-whisper, Piper |
| Auth | Clerk, or a local demo mode |

## Run it locally

Demo mode skips Clerk and signs you in as a seeded candidate, company or admin, so you can see the whole product without creating accounts.

**You need:** Node.js 18+, pnpm, Docker, and an [OpenRouter](https://openrouter.ai) API key.

```bash
cp .env.example .env     # set DEMO_MODE=true, NEXT_PUBLIC_DEMO_MODE=true and OPENROUTER_API_KEY
pnpm install
pnpm db:setup            # Postgres in Docker, migrations, demo personas and 10 challenges
pnpm dev                 # web on :3000, API on :4000
```

Open http://localhost:3000 and pick a role. Without an AI key the app renders, but submissions are not scored. Set `STAGE2_AUTO_APPROVE=true` to skip the admin approval step before the interview.

### Voice interview (optional)

The helper scripts are currently written for Windows.

```bash
pnpm speech:setup        # one time: creates a virtual environment outside the repo
pnpm speech              # starts the speech service on 127.0.0.1:8765
pnpm speech:test         # Piper speaks, Whisper transcribes it back, prints accuracy and speed
```

The [speech service guide](services/speech/README.md) covers the Piper voice file and GPU setup.

<details>
<summary><b>Running with real sign-in (Clerk)</b></summary>

<br>

You need a PostgreSQL database and a Clerk application.

```bash
pnpm install
pnpm -C apps/api prisma:generate
pnpm -C apps/api prisma:migrate
pnpm dev:api
pnpm dev:web
```

Take the variables from [`.env.example`](.env.example), keep `DEMO_MODE=false`, and put the Clerk publishable key in `apps/web/.env.local`. See [Architecture: authentication and authorization](docs/ARCHITECTURE.md#authentication-and-authorization). Clerk establishes identity, the API enforces access, and PostgreSQL is the source of truth.

</details>

## Repository layout

```
apps/
  api/                Express + Prisma
  web/                Next.js dashboard and interview room
services/
  speech/             Local speech-to-text and text-to-speech
packages/
  shared-config/      Route constants and shared config
  shared-types/       TypeScript types and API contracts
  shared-validation/  Zod schemas
```

| Command | Purpose |
|---|---|
| `pnpm dev` | Web and API together |
| `pnpm build` | Build all workspace packages |
| `pnpm lint` | Lint workspaces |
| `pnpm test` | Run workspace tests |

## Known limits

- Only public GitHub repositories are read, and very large ones are sampled within the limits above.
- Speech recognition is English only and sometimes mishears technical terms.
- AI scoring can be wrong. Read the written reasons before acting on a number.
- Some API integration tests do not load yet because of a missing test dependency (`jsonwebtoken`).

## Documentation

[Documentation hub](docs/README.md) · [Domain model](docs/DOMAIN.md) · [Architecture](docs/ARCHITECTURE.md) · [Backend API](docs/backend/README.md) · [Development](docs/DEVELOPMENT.md) · [Dependencies](docs/dependencies/dependencies.md)

---

<p align="center">
  Built by <a href="https://github.com/asadsheikh91">Asad Amad</a> · MIT license
</p>
