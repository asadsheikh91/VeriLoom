# Backend API reference

The **VeriLoom API** (`apps/api`) is an **Express** service written in **TypeScript**. It exposes JSON endpoints under `/api/*`, validates input with **Zod**, persists state in **PostgreSQL** via **Prisma**, and authenticates callers with **Clerk** session tokens (Bearer JWT).

## Responsibilities

| Area | Description |
|------|-------------|
| Identity bridge | Maps Clerk `userId` → internal `User` row (`clerkUserId` unique) |
| Authorization | Resolves effective role from DB + profiles; enforces `requireRole` per route |
| Domain | Tracks, tasks, submissions, evaluations, skill profiles, company discovery, admin operations |
| Contracts | Standard success/error JSON envelopes (see `@veriloom/shared-types`) |

## Base URLs and health

| Method | Path | Auth | Description |
|--------|------|------|---------------|
| GET | `/api/health` | No | Liveness-style check |
| GET | `/api/v1/health` | No | Same payload; versioned namespace for future use |

Successful health responses return `{ success: true, data: { status: 'ok' } }` (via shared `ok()` helper).

## Authentication

All protected routes expect:

```http
Authorization: Bearer <clerk_session_jwt>
```

The API validates the token using **`CLERK_SECRET_KEY`**. After validation, **`resolveRequestAccess`** provisions or loads the internal user and sets **`req.localAuth`**.

There is **no** first-party `/api/auth/login` or `/api/auth/register`; registration and password recovery are handled in **Clerk** and the Next.js app.

## Auth and onboarding

| Method | Path | Middleware | Description |
|--------|------|------------|-------------|
| GET | `/api/auth/me` | `requireAuth` | Current user summary from DB (id, role resolution, onboarding flags) |
| GET | `/api/auth/me/profile` | `requireAuth` | Profile view for current user |
| POST | `/api/auth/resolve-role` | `requireAuth` | Set `INDIVIDUAL` or `COMPANY` role during onboarding |
| POST | `/api/auth/complete-profile` | `requireAuth` | Complete profile fields after role selection |

## Profiles

Requires `requireAuth` + `requireRole` as noted.

| Method | Path | Roles |
|--------|------|--------|
| POST | `/api/profiles/individual` | `INDIVIDUAL`, `ADMIN` |
| GET | `/api/profiles/individual/me` | `INDIVIDUAL`, `ADMIN` |
| PATCH | `/api/profiles/individual/me` | `INDIVIDUAL`, `ADMIN` |
| POST | `/api/profiles/company` | `COMPANY`, `ADMIN` |
| GET | `/api/profiles/company/me` | `COMPANY`, `ADMIN` |
| PATCH | `/api/profiles/company/me` | `COMPANY`, `ADMIN` |

## Tracks and tasks

### Tracks

| Method | Path | Auth | Roles |
|--------|------|------|--------|
| GET | `/api/tracks` | No | List tracks |
| GET | `/api/tracks/:slugOrId` | No | Track detail |
| POST | `/api/tracks` | Yes | `ADMIN` |
| PATCH | `/api/tracks/:trackId` | Yes | `ADMIN` |

### Tasks

| Method | Path | Auth | Roles |
|--------|------|------|--------|
| GET | `/api/tasks` | No | List tasks (query validated) |
| GET | `/api/tasks/:taskId` | No | Task detail |
| POST | `/api/tasks` | Yes | `ADMIN` |
| PATCH | `/api/tasks/:taskId` | Yes | `ADMIN` |

> **Note:** Admin track/task management is also mounted under `/api/admin/tracks` and `/api/admin/tasks` (same handlers, explicit admin prefix).

## Submissions

| Method | Path | Roles / notes |
|--------|------|----------------|
| POST | `/api/submissions` | `INDIVIDUAL`, `ADMIN` |
| GET | `/api/submissions/me` | Authenticated |
| GET | `/api/submissions/me/:submissionId` | Authenticated |
| PATCH | `/api/submissions/me/:submissionId/submit` | `INDIVIDUAL`, `ADMIN` |

## Evaluations

| Method | Path | Roles / notes |
|--------|------|----------------|
| POST | `/api/evaluations` | `ADMIN` — start evaluation for a submitted submission |
| GET | `/api/evaluations/submission/:submissionId` | Authenticated — admin or submission owner |
| GET | `/api/evaluations/:evaluationId/questions` | Authenticated — admin or submission owner |
| POST | `/api/evaluations/:evaluationId/questions/generate` | `ADMIN` — optional AI when configured |
| POST | `/api/evaluations/:evaluationId/answers` | `INDIVIDUAL` |
| POST | `/api/evaluations/:evaluationId/score-answers` | `ADMIN` — optional AI when configured |
| POST | `/api/evaluations/:evaluationId/finalize` | `ADMIN` |

## Skill profiles

| Method | Path | Roles / notes |
|--------|------|----------------|
| GET | `/api/skill-profiles/me` | Authenticated |
| GET | `/api/skill-profiles/me/:trackId` | Authenticated |
| POST | `/api/skill-profiles/refresh/:trackId` | `INDIVIDUAL`, `ADMIN` |
| POST | `/api/admin/skill-profiles/refresh/:userId/:trackId` | `ADMIN` |

## Company (candidate discovery)

All require `COMPANY`.

| Method | Path |
|--------|------|
| GET | `/api/company/candidates` |
| GET | `/api/company/candidates/compare` |
| GET | `/api/company/candidates/:userId` |

## Admin

All routes require `ADMIN`.

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/admin/tracks` | Create track |
| PATCH | `/api/admin/tracks/:trackId` | Update track |
| POST | `/api/admin/tasks` | Create task |
| PATCH | `/api/admin/tasks/:taskId` | Update task |
| GET | `/api/admin/users` | List users |
| GET | `/api/admin/users/:userId` | User detail |
| GET | `/api/admin/evaluations` | List evaluations |
| GET | `/api/admin/evaluations/:id` | Evaluation detail |

## Technology stack

| Layer | Choice |
|-------|--------|
| Runtime | Node.js |
| HTTP | Express 4 |
| Auth (verify) | `@clerk/express` |
| ORM | Prisma → PostgreSQL |
| Validation | Zod |
| Security headers | Helmet |
| CORS | `cors` (origin from config) |
| Logging | Morgan + internal logger |

## Configuration

Environment variables are parsed at startup (`apps/api/src/config/env.ts`). Required in all environments:

- `DATABASE_URL`
- `CLERK_SECRET_KEY`

Optional / conditional:

- `PORT` or `PORT_API` (default **4000**)
- `CORS_ORIGIN`
- `NODE_ENV`
- `BODY_LIMIT` (JSON body size)
- **AI:** `AI_PROVIDER=openai`, `OPENAI_API_KEY`, `OPENAI_MODEL` — required together when AI features are enabled

See root **`.env.example`** for a template.

## Optional AI behavior

When OpenAI is configured, evaluation flows may generate or score content through the AI module. If not configured, dependent endpoints should fail gracefully (e.g. not implemented or validation error per implementation). Do not log API keys.

## Testing

- **Unit / middleware tests:** Vitest (`apps/api/vitest.config.ts`), with Clerk resolution mocked in `tests/setup-env.ts` for deterministic JWT-based tests.
- **Integration tests:** Under `tests/integration/`; require database and migrations.

Run from `apps/api`:

```bash
pnpm test:run
```

## Related documentation

- [Architecture](../ARCHITECTURE.md) — auth flow and system context
- [Domain model](../DOMAIN.md) — business vocabulary
- [Development](../DEVELOPMENT.md) — local setup
