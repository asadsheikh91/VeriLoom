# API tests (Vitest + Supertest)

## Layout

| Area | Path | What it covers |
|------|------|----------------|
| Smoke | `tests/*.test.ts` | Health, 404, light auth checks — **no database** |
| Integration | `tests/integration/backend-modules.test.ts` | **All backend modules** end-to-end against PostgreSQL |
| Helpers | `tests/helpers/`, `tests/integration/helpers/` | App factory, DB reset |

### Module map (integration suite)

- **M0** — Health
- **M1** — Auth (register, login, `/me`, `/me/profile`)
- **M2** — Profiles (individual + company)
- **M3** — Tracks & tasks (public reads, admin CRUD, `/api/admin/tracks`)
- **M4** — Submissions (create, list, detail, submit, COMPANY forbidden)
- **M5** — Evaluations (start, questions, answers, score with **mocked AI**, finalize, generate questions)
- **M6** — Skill profiles (refresh, list, admin refresh)
- **M7** — Company candidates (list, detail, compare)
- **M8** — Admin users & evaluations APIs
- **M9** — Authorization boundaries

OpenAI is **mocked** in the integration file; no `OPENAI_API_KEY` required for those tests.

## Run

```bash
# From apps/api
pnpm test          # watch
pnpm run test:run  # CI / one shot
```

From monorepo root:

```bash
pnpm -C apps/api run test:run
```

## Database (integration tests)

Integration tests **truncate all tables** and seed data. You need:

1. PostgreSQL reachable at `DATABASE_URL` (set in `apps/api/.env` or env).
2. Schema in sync: `pnpm -C apps/api prisma:migrate deploy` (or `prisma migrate dev`).

If `DATABASE_URL` is wrong or Postgres is down, integration tests will fail on connect or truncate.

Smoke-only runs: the default `DATABASE_URL` fallback in `tests/setup-env.ts` is enough for tests that never open Prisma; integration always uses the real client.

## Main code notes

1. **Evaluation `score` vs `finalScore`** — Skill profile and company flows query completed evaluations with `score` not null. Scoring previously only persisted `finalScore`. `evaluations.repository` now sets `score` to the same aggregate value when scoring so refresh/list flows work.

2. **`GET /api/tasks/:taskId`** — This route does **not** use `requireAuth`, so JWT is ignored. Admins cannot load `DRAFT` tasks via this URL today; the integration suite documents that with a 404 expectation even when `Authorization` is sent.

3. **Auth rate limit in Vitest** — `auth-rate-limit` skips when `VITEST === 'true'` so large integration suites do not hit 429.
