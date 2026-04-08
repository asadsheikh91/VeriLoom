# Development guide

Conventions and commands for engineers working on VeriLoom locally and in CI.

## Prerequisites

| Requirement | Notes |
|-------------|--------|
| Node.js | `>= 18` (see root `package.json` `engines`) |
| pnpm | Workspace installs and scripts assume pnpm |
| PostgreSQL | Running instance; connection string in `DATABASE_URL` |
| Clerk | Application in Clerk Dashboard; keys for web + API |

## Initial setup

1. Clone the repository.
2. From the repository root:

   ```bash
   pnpm install
   ```

3. Configure environment variables:
   - Copy or merge `.env.example` at the repo root for shared values (`DATABASE_URL`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_API_BASE_URL`, etc.).
   - For the web app, configure `apps/web/.env.local` with Clerk **publishable** key and URLs as required by `@clerk/nextjs` (see Clerk docs for your template).

4. Generate Prisma client and apply migrations:

   ```bash
   pnpm -C apps/api prisma:generate
   pnpm -C apps/api prisma:migrate
   ```

## Running applications

| Goal | Command |
|------|---------|
| Web (Next.js dev server) | `pnpm dev` or `pnpm dev:web` from root, or `pnpm -C apps/web dev` |
| API (Express with watch) | `pnpm dev:api` from root, or `pnpm -C apps/api dev` |

Typical local pairing: API on port **4000** (or `PORT` / `PORT_API`) and web pointing to it via `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000`.

## Build and quality

| Goal | Command |
|------|---------|
| Build all workspace packages | `pnpm build` (root) |
| Lint all | `pnpm lint` |
| API unit tests | `pnpm -C apps/api test:run` |
| API tests (watch) | `pnpm -C apps/api test` |

Integration tests under `apps/api/tests/integration/` expect a reachable database and are excluded from the default quick loop unless you run them explicitly.

## Project conventions

- **TypeScript** throughout API and web; strictness per package `tsconfig`.
- **API validation:** Zod schemas with `validate-request.middleware.ts` for body/query/params.
- **Errors:** Centralized error middleware; use `ApiError` for predictable status codes and error codes.
- **Auth:** Do not use Clerk metadata for permission decisions in new code; use `req.localAuth` and service-layer checks.

## Database workflow

- Schema changes: edit `apps/api/prisma/schema.prisma`, then create a migration (`pnpm -C apps/api prisma:migrate` in development).
- Inspect data: `pnpm -C apps/api prisma:studio`.

## Useful paths

| Path | Contents |
|------|----------|
| `apps/api/src/auth/` | Request access resolution, Clerk gateway, effective role helpers |
| `apps/api/src/modules/` | Domain modules |
| `apps/web/app/` | Next.js App Router pages |
| `apps/web/src/providers/` | React providers (e.g. auth context) |
| `packages/shared-types/src/` | Cross-app types |

## Getting help

- Start with [Documentation index](./README.md).
- For HTTP contracts, [Backend README](./backend/README.md).
- For business language, [Domain model](./DOMAIN.md).
