# Architecture

This document describes **how VeriLoom is built**, how requests flow, and where security boundaries lie. It complements the [domain model](./DOMAIN.md) and the [backend route catalog](./backend/README.md).

## System context

VeriLoom is a **pnpm monorepo** with two deployable applications and shared libraries:

```mermaid
flowchart LR
  subgraph clients [Clients]
    Browser[Browser]
  end
  subgraph edge [Auth provider]
    Clerk[Clerk]
  end
  subgraph apps [Applications]
    Web[Next.js apps/web]
    API[Express apps/api]
  end
  subgraph data [Data]
    PG[(PostgreSQL)]
  end
  Browser --> Web
  Browser --> Clerk
  Web --> API
  Web --> Clerk
  API --> Clerk
  API --> PG
```

- **Web** handles UI, client-side navigation, and obtains Clerk session tokens.
- **API** validates Clerk-issued bearer tokens, resolves the internal user, and executes domain logic against PostgreSQL.

## Authentication and authorization

### Identity (Clerk)

- **Web:** `@clerk/nextjs` manages sign-in, sign-up, and session.
- **API:** `@clerk/express` `clerkMiddleware` attaches session to each request; the backend reads the authenticated Clerk user id from the request.

Clerk answers: **who is calling** (subject authentication).

### Access (API + database)

After authentication, the API runs **`resolveRequestAccess`** (see `apps/api/src/auth/resolve-request-access.ts`):

1. Read **Clerk user id** from the session.
2. **Find or create** the internal `User` row keyed by `clerkUserId`.
3. Compute **effective role** from PostgreSQL: `User.role` plus presence of the appropriate profile (`IndividualProfile` / `CompanyProfile`), with `ADMIN` handled as a special case.

The result is attached to Express as **`req.localAuth`** (`userId`, `clerkUserId`, optional `role`, `roleResolved`).

**Route guards:**

- `requireAuth` — must have a valid Clerk session and a provisioned internal user.
- `requireRole(...)` — must have an **effective** role in the allowed set.

The API therefore answers: **what this caller may do** (authorization).

### Clerk metadata (non-authoritative)

The backend may **mirror** onboarding and role state into Clerk public/private metadata so the Next.js middleware can optimize redirects. **Authorization decisions for REST endpoints must not rely on Clerk metadata alone**; they use `req.localAuth` derived from the database.

### Frontend guards

Dashboard layouts may use client guards (e.g. role-based UI) for **experience only**. Sensitive operations remain protected by the API.

## Request path (typical authenticated call)

```mermaid
sequenceDiagram
  participant B as Browser
  participant W as Next.js
  participant C as Clerk
  participant A as Express API
  participant D as PostgreSQL
  B->>W: User action
  W->>C: getToken()
  C-->>W: Session JWT
  W->>A: HTTPS + Authorization Bearer
  A->>A: clerkMiddleware + resolveRequestAccess
  A->>D: Prisma queries / transactions
  D-->>A: Rows
  A-->>W: JSON success/error envelope
```

Shared API response contracts live in `@veriloom/shared-types`; the web client uses `NEXT_PUBLIC_API_BASE_URL` to target the API.

## Backend modularity

The API registers routes in `apps/api/src/routes/index.ts`. Feature areas live under `apps/api/src/modules/*`, each with routes, controllers, services, repositories, and Zod validation where applicable:

| Module | Responsibility |
|--------|----------------|
| `auth` | `/api/auth/me`, onboarding completion, role resolution |
| `profiles` | Individual and company profiles |
| `tracks` | Track listing and admin CRUD (also exposed under `/api/admin/tracks`) |
| `tasks` | Task listing (public reads); admin writes |
| `submissions` | Candidate submissions and submit flow |
| `evaluations` | Evaluation lifecycle, questions, answers, scoring, finalize |
| `skill-profiles` | Per-track skill metrics and refresh |
| `company` | Candidate listing, compare, detail |
| `admin` | Admin aliases for tracks/tasks plus user and evaluation listings |

Cross-cutting concerns include `middleware/` (auth, roles, validation, errors, rate limits), `auth/` (Clerk gateway, access resolution helpers), and `contracts/` for response shapes.

## Data layer

- **ORM:** Prisma (`apps/api/prisma/schema.prisma`)
- **Migrations:** `apps/api/prisma/migrations`
- **Identifiers:** UUIDs for primary keys on core entities

Refer to the Prisma schema for enums and relationships; the [domain doc](./DOMAIN.md) summarizes the business meaning.

## Shared packages

| Package | Role |
|---------|------|
| `@veriloom/shared-config` | Route constants and shared configuration values |
| `@veriloom/shared-types` | TypeScript types and API contract types consumed by web and API |
| `@veriloom/shared-validation` | Zod schemas intended for reuse (version alignment with API’s Zod major may vary—verify at build time) |

## Security notes

- **Helmet** and **CORS** are configured on the API (`apps/api/src/app.ts`); allowed origins come from configuration.
- **Secrets** (`CLERK_SECRET_KEY`, `DATABASE_URL`, optional `OPENAI_API_KEY`) must never be committed; use `.env` / secret managers in each environment.
- **Rate limiting** may apply to sensitive auth-adjacent paths (see middleware).

## Observability

- HTTP logging via **Morgan** in development-style setups.
- Structured logging utilities under `apps/api/src/utils/logger.ts` for application events.

## Extension points

- **New resource modules:** Follow the existing module pattern (routes → controller → service → repository).
- **Additional identity providers:** Would introduce a mapping layer similar to `clerkUserId` while keeping internal `User.id` as the join key (future evolution; not required for current Clerk-only deployment).
