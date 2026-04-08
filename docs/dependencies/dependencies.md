# Dependency inventory

This document summarizes **first-party workspace packages** and **major third-party dependencies** for VeriLoom. For exact versions and full transitive trees, refer to each package’s `package.json` and the root `pnpm-lock.yaml`.

## System requirements

| Component | Version / notes |
|-----------|------------------|
| Node.js | `>= 18` (root `engines`) |
| Package manager | **pnpm** (workspaces) |
| Database | **PostgreSQL** (`DATABASE_URL`) |

## Workspace topology

```
veriloom/                 # root workspace
├── apps/api                # @veriloom/api
├── apps/web                # @veriloom/web
├── packages/shared-config  # @veriloom/shared-config
├── packages/shared-types   # @veriloom/shared-types
└── packages/shared-validation # @veriloom/shared-validation
```

## Root (`package.json`)

**Purpose:** Workspace orchestration, shared ESLint / TypeScript / Prettier toolchain.

**Dev dependencies (high level):** TypeScript 5.x, ESLint 8.x ecosystem, Prettier.

**Runtime dependencies:** None declared at root (applications own their stacks).

## API — `@veriloom/api`

**Runtime (representative):**

| Dependency | Role |
|------------|------|
| `express` | HTTP server |
| `@clerk/express` | Session / JWT verification |
| `@prisma/client` | Database access |
| `zod` | Request validation and env parsing |
| `cors`, `helmet`, `morgan` | CORS, security headers, HTTP logging |
| `dotenv` | Environment loading |
| `express-rate-limit` | Rate limiting for sensitive routes |
| `@veriloom/shared-config`, `shared-types` | Internal contracts |

**Dev:** `typescript`, `tsx`, `prisma` CLI, `vitest`, `supertest`, typings for Express stack.

## Web — `@veriloom/web`

**Runtime (representative):**

| Dependency | Role |
|------------|------|
| `next`, `react`, `react-dom` | App framework and UI |
| `@clerk/nextjs` | Authentication UI and session |
| `tailwindcss`, `clsx`, `tailwind-merge`, `class-variance-authority` | Styling utilities |
| `lucide-react` | Icons |
| `zod` | Client-side validation where used |
| `@veriloom/shared-config`, `shared-types`, `shared-validation` | Shared constants and schemas |

**Dev:** `eslint`, `eslint-config-next`, TypeScript, React typings, PostCSS / Tailwind toolchain.

## Shared packages

### `@veriloom/shared-config`

Route and configuration constants consumed by web (and optionally tooling). No heavy runtime deps in package manifest.

### `@veriloom/shared-types`

Shared TypeScript types and API response shapes. Published-style layout (`main`/`types` → `dist/`); build with `tsc`.

### `@veriloom/shared-validation`

Zod-based validation schemas for reuse across apps. Depends on **Zod** (note: major version may differ from `apps/api`—align during upgrades).

## Install and lockfile

From repository root:

```bash
pnpm install
```

The lockfile **`pnpm-lock.yaml`** is the source of truth for resolved versions in CI and production image builds.

## Security and compliance

- Rotate **Clerk** and **database** credentials per environment; never commit secrets.
- Review **OpenAI** (or other AI provider) usage against your data-processing policy when enabled.
- Run `pnpm audit` / organization tooling periodically on the lockfile.

## Maintenance

When adding a dependency:

1. Prefer adding it to the **smallest** workspace that needs it (avoid bloating root).
2. Update this document only when introducing a **new category** of dependency (e.g. a new database, queue, or auth provider).
3. Rebuild shared packages after type or schema changes before consuming apps pick them up.
