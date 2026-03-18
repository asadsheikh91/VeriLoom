# Backend (API) — SkillProof

The backend in `apps/api` provides the core domain API for SkillProof: authentication, profiles, tracks/tasks, submissions, evaluations, skill verification, and company candidate discovery.

## What the backend does (functionality)

- **Authentication & authorization**
  - Email/password auth with **JWT** access tokens.
  - **Role-based access control** (RBAC) using `UserRole`: `INDIVIDUAL`, `COMPANY`, `ADMIN`.
- **Profiles**
  - Candidates maintain an **Individual profile** (name, links, bio).
  - Companies maintain a **Company profile** (company metadata).
- **Tracks & tasks**
  - Skill **tracks** group tasks.
  - **Tasks** belong to tracks and include instructions, expected output, difficulty, and status (`DRAFT`/`PUBLISHED`/`ARCHIVED`).
- **Submissions**
  - Candidates create task **submissions** (attempt number, repo URL, explanation, assets).
  - Submissions move through states (`IN_PROGRESS` → `SUBMITTED`).
  - Non-admin candidates can only submit for **published** tasks.
- **Evaluations**
  - Admins can start an evaluation for a submitted submission, with a time window.
  - Candidates submit answers to evaluation questions during the window.
  - Admins score answers and finalize evaluations.
  - (Optional) **AI-assisted** question generation and answer scoring via an OpenAI provider when configured.
- **Skill profiles**
  - Candidates have per-track **SkillProfiles** with verified level and computed stats (average score, completed task count, last evaluated).
  - Users (and admins) can trigger recomputation/refresh for a track.
- **Company candidate discovery**
  - Company users can list candidates, view a candidate’s detail, and compare candidates.
  - Candidate visibility is restricted to candidates with **completed evaluations** in candidate detail.

## Implemented API modules & routes (current)

Base paths: `/api/*` (and an optional foundation `/api/v1/*` for health).

### Health

- `GET /api/health`
- `GET /api/v1/health`

### Auth

- `POST /api/auth/register` (register `INDIVIDUAL` or `COMPANY`)
- `POST /api/auth/login`
- `GET /api/auth/me` (requires auth)
- `GET /api/auth/me/profile` (requires auth; current user profile view)

### Profiles (requires auth + role)

- `POST /api/profiles/individual` (role: `INDIVIDUAL`/`ADMIN`)
- `GET /api/profiles/individual/me` (role: `INDIVIDUAL`/`ADMIN`)
- `PATCH /api/profiles/individual/me` (role: `INDIVIDUAL`/`ADMIN`)

- `POST /api/profiles/company` (role: `COMPANY`/`ADMIN`)
- `GET /api/profiles/company/me` (role: `COMPANY`/`ADMIN`)
- `PATCH /api/profiles/company/me` (role: `COMPANY`/`ADMIN`)

### Tracks

- `GET /api/tracks` (public)
- `GET /api/tracks/:slugOrId` (public)
- `POST /api/tracks` (role: `ADMIN`)
- `PATCH /api/tracks/:trackId` (role: `ADMIN`)

### Tasks

- `GET /api/tasks` (public; validated query filters)
- `GET /api/tasks/:taskId` (public)
- `POST /api/tasks` (role: `ADMIN`)
- `PATCH /api/tasks/:taskId` (role: `ADMIN`)

### Submissions (requires auth)

- `POST /api/submissions` (role: `INDIVIDUAL`/`ADMIN`)
- `GET /api/submissions/me` (current user)
- `GET /api/submissions/me/:submissionId` (current user)
- `PATCH /api/submissions/me/:submissionId/submit` (current user)

### Evaluations (requires auth)

- `POST /api/evaluations` (role: `ADMIN`)
- `GET /api/evaluations/submission/:submissionId` (authenticated; admin or submission owner)
- `GET /api/evaluations/:evaluationId/questions` (authenticated; admin or submission owner)
- `POST /api/evaluations/:evaluationId/questions/generate` (role: `ADMIN`, optional AI)
- `POST /api/evaluations/:evaluationId/answers` (role: `INDIVIDUAL`)
- `POST /api/evaluations/:evaluationId/score-answers` (role: `ADMIN`, optional AI)
- `POST /api/evaluations/:evaluationId/finalize` (role: `ADMIN`)

### Skill profiles (requires auth)

- `GET /api/skill-profiles/me` (current user)
- `GET /api/skill-profiles/me/:trackId` (current user)
- `POST /api/skill-profiles/refresh/:trackId` (role: `INDIVIDUAL`/`ADMIN`)
- `POST /api/admin/skill-profiles/refresh/:userId/:trackId` (role: `ADMIN`)

### Company (requires auth; role: `COMPANY`)

- `GET /api/company/candidates`
- `GET /api/company/candidates/compare`
- `GET /api/company/candidates/:userId`

### Admin (requires auth; role: `ADMIN`)

- `POST /api/admin/tracks`
- `PATCH /api/admin/tracks/:trackId`
- `POST /api/admin/tasks`
- `PATCH /api/admin/tasks/:taskId`
- `GET /api/admin/users`
- `GET /api/admin/users/:userId`
- `GET /api/admin/evaluations`
- `GET /api/admin/evaluations/:id`

## System / stack

- **Language/runtime**: TypeScript on Node.js (repo requires Node `>=18`)
- **Framework**: Express
- **Database**: PostgreSQL
- **ORM**: Prisma (`apps/api/prisma/schema.prisma`)
- **Validation**: Zod (request validation middleware)
- **Auth**: JWT bearer tokens + RBAC
- **Security**: Helmet + CORS
- **Logging**: Morgan + app logger utilities
- **AI (optional)**: OpenAI provider (returns `501` when not configured)

## Environment configuration

Env vars are validated at startup (Zod). See `.env.example`.

Required:

- `DATABASE_URL`
- `JWT_SECRET`
- `JWT_EXPIRES_IN` (default `1d`)
- `PORT` or `PORT_API` (default `4000`)
- `CORS_ORIGIN` (optional; default `*`)

Optional AI (only if enabling AI endpoints):

- `AI_PROVIDER=openai`
- `OPENAI_API_KEY`
- `OPENAI_MODEL` (default: `gpt-4.1-mini`)

