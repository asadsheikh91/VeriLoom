# VeriLoom

**VeriLoom** is a **proof-of-skill hiring platform**. Candidates complete structured tasks within skill tracks, submit evidence, and progress through rubric-based evaluations. Companies discover and compare talent using profiles and evaluation outcomes. Administrators operate the catalog of tracks and tasks and run the evaluation lifecycle.

This repository is a **TypeScript monorepo** (pnpm workspaces): a **Next.js** client, an **Express** API, **PostgreSQL** via Prisma, and **Clerk** for authentication.

---

## Why this exists

Traditional hiring signals often underweight **demonstrated ability**. VeriLoom centers the workflow on:

- **Structured tasks** tied to **skill tracks**
- **Submissions** with artifacts and explanations
- **Evaluations** with questions, scoring, and optional AI-assisted steps
- **Skill profiles** that summarize verified progress per track

---

## Documentation

| Resource | Description |
|----------|-------------|
| **[Documentation hub](docs/README.md)** | Index of all technical docs |
| **[Domain model](docs/DOMAIN.md)** | Roles, entities, and business vocabulary |
| **[Architecture](docs/ARCHITECTURE.md)** | System design, auth boundaries, data flow |
| **[Backend API](docs/backend/README.md)** | REST catalog, stack, configuration |
| **[Development](docs/DEVELOPMENT.md)** | Local setup, scripts, conventions |
| **[Dependencies](docs/dependencies/dependencies.md)** | Workspace and key third-party inventory |

---

## Repository structure

```
apps/
  api/          Express + Prisma + Clerk verification
  web/          Next.js (App Router) + Clerk + dashboard UI
packages/
  shared-config/      Route constants and shared config
  shared-types/       TypeScript types and API contracts
  shared-validation/  Zod schemas for reuse
```

---

## Run the demo (no Clerk account needed)

Demo mode skips Clerk and signs you in as a seeded Candidate, Company or Admin, so you can see the whole product in a few minutes.

**Prerequisites:** Node.js ≥ 18, pnpm, Docker, and an [OpenRouter](https://openrouter.ai) API key (any Claude model works).

```bash
cp .env.example .env     # then set DEMO_MODE=true, NEXT_PUBLIC_DEMO_MODE=true and OPENROUTER_API_KEY
pnpm install
pnpm db:setup            # starts Postgres in Docker, applies migrations, seeds personas + 10 challenges
pnpm dev                 # API on :4000, web on :3000
```

Open http://localhost:3000 and pick a role. Without an AI key everything renders, but submissions are not scored.

### What the AI does

1. **Stage 1 reads the code.** When a candidate submits a GitHub repo, the evaluator reads the README, manifests, source and tests (capped, read-only, GitHub URLs only), checks the code actually calls the API named in the brief, and scores against the company rubric. A claim the code does not support, such as "full Jest suite" with no test files, loses marks.
2. **Stage 2 is an interview about their own code.** Questions are generated from the submission and its Stage 1 findings, then asked by voice. After each answer the interviewer decides whether to ask one probing follow-up. Tab switches, copy/paste and focus loss are logged and shown to the company next to the score.

### Voice interview (optional, fully local)

Speech-to-text (faster-whisper) and text-to-speech (Piper) run on your machine, so no audio leaves it. Without the service the interview falls back to typing.

```bash
pnpm speech:setup        # one-time: creates a venv outside the repo and installs dependencies
pnpm speech              # starts the speech service on 127.0.0.1:8765
pnpm speech:test         # Piper speaks, Whisper transcribes it back, prints accuracy and speed
```

See [`services/speech/README.md`](services/speech/README.md) for the Piper voice file and GPU notes.

---

## Quick start (local, with Clerk)

**Prerequisites:** Node.js **≥ 18**, **pnpm**, **PostgreSQL**, a **Clerk** application (keys for web and API).

```bash
pnpm install
pnpm -C apps/api prisma:generate
pnpm -C apps/api prisma:migrate
```

Configure environment variables from **[`.env.example`](.env.example)** at the repo root, and add Clerk publishable key and related URLs in **`apps/web/.env.local`** per Clerk’s Next.js guidance.

**Run services:**

```bash
pnpm dev:api    # API (default port 4000 unless PORT / PORT_API set)
pnpm dev:web    # Next.js dev server
```

Point the web app at the API with `NEXT_PUBLIC_API_BASE_URL` (e.g. `http://localhost:4000`).

---

## Scripts (root)

| Command | Purpose |
|---------|---------|
| `pnpm dev` / `pnpm dev:web` | Start Next.js |
| `pnpm dev:api` | Start API with watch |
| `pnpm build` | Build all workspace packages |
| `pnpm lint` | Lint workspaces |
| `pnpm test` | Run tests in workspaces that define them |

---

## Product principles (engineering)

1. **Clerk establishes identity** — Sign-in and sessions are delegated to Clerk.
2. **The API enforces access** — Roles and rules are applied on the server using database-backed context.
3. **PostgreSQL is the source of truth** — Internal users, profiles, submissions, and evaluations are authoritative in our schema.

Details: [Architecture — Authentication and authorization](docs/ARCHITECTURE.md#authentication-and-authorization).

---

## License

MIT (see root `package.json`).
