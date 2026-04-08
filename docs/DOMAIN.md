# Domain model

This document describes **what VeriLoom models in the real world** and how those concepts map to the product. It is the vocabulary shared by product, design, and engineering.

## Product intent

VeriLoom is a **proof-of-skill hiring platform**:

- **Candidates (individuals)** work through structured **tasks** inside **skill tracks**, submit evidence, and may enter **evaluations** that score their work.
- **Companies** discover and compare candidates using **profiles** and **evaluation outcomes** where policy allows.
- **Administrators** curate **tracks** and **tasks**, run **evaluations**, and oversee users.

The platform optimizes for **demonstrated competence** (submissions + evaluations) rather than résumé-only signals.

## User roles

The system distinguishes three application roles, stored on the internal `User` record and aligned with onboarding:

| Role | Typical actor | Primary goals |
|------|----------------|---------------|
| `INDIVIDUAL` | Job seeker / candidate | Complete tasks, submit work, participate in evaluations, build skill profiles |
| `COMPANY` | Hiring organization | Browse and compare candidates, view detail where permitted |
| `ADMIN` | Platform operator | Manage tracks/tasks, run evaluations, list users and evaluations |

**Onboarding:** After Clerk sign-up, the user is provisioned in the database. Role selection and profile completion are completed through API flows (`resolve-role`, `complete-profile`) so that **role and profile state remain authoritative in PostgreSQL**. Clerk session metadata may be updated for UX (e.g. redirects) but is not the source of truth for API authorization.

## Core entities

### Skill track

A **track** groups related tasks under a stable `slug` (e.g. a technology or competency area). Tracks are listed publicly; creation and updates are admin-only.

### Task

A **task** belongs to exactly one track. It includes instructions, difficulty, optional rubric criteria, and a **lifecycle status** (`DRAFT`, `PUBLISHED`, `ARCHIVED`). Candidates generally interact only with **published** tasks for new submissions, per service rules.

### Submission

A **submission** links a user to a task for a specific **attempt** (`taskId`, `userId`, `attemptNumber` unique). It can include repository URL, explanation, and **assets** (files, links, screenshots). Status progresses from `IN_PROGRESS` toward `SUBMITTED` (and may be `WITHDRAWN`).

### Evaluation

When a submission is submitted, an **evaluation** may be created by an admin with a **time window**. The evaluation holds **questions**; the candidate submits **answers** during the window. Admins may **score** answers (optionally assisted by AI when configured) and **finalize** the evaluation, producing scores and feedback used downstream.

**One evaluation per submission** in the current schema (`submissionId` unique on `Evaluation`).

### Skill profile

Per user and per track, a **skill profile** aggregates verification level and statistics (e.g. completed task count, average score, last evaluated time). Profiles can be **refreshed** to recompute metrics from submissions and evaluations.

### Profiles (individual vs company)

- **Individual profile:** Person-level fields (name, headline, bio, links).
- **Company profile:** Organization fields (company name, website, industry, description).

Each internal user has at most one profile type consistent with their role path.

## Company candidate discovery

Company users can **list candidates**, **compare** a bounded set of users, and open **candidate detail** for a specific internal user ID. Visibility rules (e.g. requiring completed evaluations for certain detail) are enforced in the **company service layer** so they cannot be bypassed by the client alone.

## AI-assisted evaluation (optional)

When `AI_PROVIDER` and credentials are configured, the API can support **generating** follow-up questions and **scoring** answers. If not configured, those code paths respond without exposing provider keys; behavior is documented in the backend reference.

## Glossary

| Term | Meaning |
|------|---------|
| Internal user id | UUID primary key in `User.id` — use this for all internal joins and authorization context |
| Clerk user id | External identifier from Clerk, stored as `User.clerkUserId` |
| Effective role | Role derived from DB `User.role` plus required profile presence (see architecture doc) |
