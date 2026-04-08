# VeriLoom — Technical Documentation

Welcome to the canonical documentation for **VeriLoom**, a proof-of-skill hiring platform. This index is intended for engineers, operators, and technical stakeholders who need to understand **what the system does**, **how it is structured**, and **how to work with it safely**.

## Documentation map

| Document | Audience | Purpose |
|----------|----------|---------|
| [Project overview](../README.md) | Everyone | Product summary, quick start, repository entry point |
| [Domain model](./DOMAIN.md) | Product & engineering | Business concepts, user roles, core entities and lifecycles |
| [Architecture](./ARCHITECTURE.md) | Engineering | System design, auth model, data flow, security boundaries |
| [Backend API](./backend/README.md) | Backend & full-stack | REST surface, modules, stack, environment |
| [Development guide](./DEVELOPMENT.md) | Contributors | Local setup, commands, testing, conventions |
| [Dependencies](./dependencies/dependencies.md) | Engineering & security | Workspace packages and third-party inventory |

## Principles (how we think about the system)

1. **Clerk proves identity** — Sign-in, sessions, and OAuth are delegated to Clerk.
2. **The API enforces access** — Authorization and business rules run in the backend, not only in the browser.
3. **PostgreSQL is the source of truth** — Internal users, roles, profiles, submissions, and evaluations live in our database; Clerk IDs are external references.

## Repository layout (high level)

```
apps/api/          Express API, Prisma, domain modules
apps/web/          Next.js application (App Router), Clerk, dashboard UX
packages/shared-*  Types, route constants, validation shared across apps
```

For deeper structure and request flows, see [Architecture](./ARCHITECTURE.md).
