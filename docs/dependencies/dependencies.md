# Dependency inventory (SkillProof)

This folder tracks **what libraries are required** to build and run SkillProof, by workspace package. Keep this in sync with each `package.json`.

## System requirements

- **Node.js**: `>= 18` (repo root `package.json`)
- **Package manager**: **pnpm** (monorepo workspaces)
- **Database**: **PostgreSQL** (API uses Prisma + `DATABASE_URL`)

## Workspace packages

### Root workspace (`/package.json`)

**Runtime dependencies**

- `bcryptjs`
- `jsonwebtoken`
- `@types/jsonwebtoken` *(note: types are typically dev-only; currently listed under root `dependencies`)*

**Dev dependencies**

- `typescript`
- `eslint`, `eslint-config-prettier`
- `@typescript-eslint/parser`, `@typescript-eslint/eslint-plugin`
- `prettier`
- `eslint-plugin-react`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y`

### API (`apps/api/package.json`)

**Runtime dependencies**

- **Server**: `express`, `cors`, `helmet`, `morgan`, `dotenv`
- **Validation**: `zod`
- **Auth**: `jsonwebtoken`, `bcryptjs`
- **DB/ORM**: `@prisma/client`
- **Internal workspaces**: `@skillproof/shared-config`, `@skillproof/shared-types`, `@skillproof/shared-validation`

**Dev dependencies**

- **TypeScript**: `typescript`, `ts-node-dev`, `@types/node`
- **Express typings**: `@types/express`
- **Middleware typings**: `@types/cors`, `@types/helmet`, `@types/morgan`
- **JWT typings**: `@types/jsonwebtoken`
- **Prisma CLI**: `prisma`

### Web (`apps/web/package.json`)

**Runtime dependencies**

- `next`, `react`, `react-dom`
- `@skillproof/shared-config`, `@skillproof/shared-types`, `@skillproof/shared-validation`

**Dev dependencies**

- `typescript`
- `eslint`, `eslint-config-next`
- `@types/node`, `@types/react`, `@types/react-dom`

### Shared packages

#### `packages/shared-config/package.json`

- No external runtime dependencies declared (TypeScript build output only).

#### `packages/shared-types/package.json`

- No external runtime dependencies declared (TypeScript build output only).

#### `packages/shared-validation/package.json`

**Runtime dependencies**

- `zod`

## Install

From repo root:

- `pnpm install`

API requires a running PostgreSQL instance and `DATABASE_URL` configured (see `.env.example`).

