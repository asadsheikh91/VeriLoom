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

## Quick start (local)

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
