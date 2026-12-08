# FridgeDoor — guide for Claude Code (and humans)

## What this is

An open-source school platform for Ontario: **class posts, absences, payments and parent–teacher messaging in one place**, replacing the mix of Google Classroom, SchoolMessenger (SafeArrival), SchoolCash Online and email. The core idea: **the most important things first**. Every post has a type (Action required, Event, Info, Photos), and the parent home screen is ordered Urgent → Action required → Coming up (14 days) → Everything else → Done.

It's real software, run with **made-up demo data** until a real school pilots it. Never add real people's data, real schools' private details, or real payment credentials.

Read before larger changes:
- `docs/decisions.md`: what's decided and why (newest first).
- `docs/user-stories.md`: what to build, with acceptance criteria and the build order.
- `docs/data-model.md`: the things in the system and their fields.
- `docs/actors-actions-targets.md`: who does what (parents, teachers, office, admin, system).

## Users (actors)

Parent/guardian, Teacher, Office staff, School admin, and the System (reminders, morning absence check, receipts). Students and board admins come later.

## Stack

- pnpm monorepo, TypeScript everywhere, Node 22+.
- `apps/web`: React + Vite, installable PWA, i18next (English and French).
- `apps/api`: NestJS. **Inject by token** (`@Inject(DB)`, `@Inject(HomeService)`), not by type: the dev server (tsx) and tests (vitest) don't emit decorator metadata.
- `packages/db`: Drizzle ORM + PostgreSQL. Tests and `pnpm dev` without `DATABASE_URL` use **PGlite** (in-memory Postgres) with the demo seed.
- `packages/shared`: types and logic used by both (e.g. `home-feed.ts`, the home screen sorting rules).
- Later: BullMQ + Redis (reminders), Stripe test mode (payments), Keycloak (board sign-in), S3/MinIO (files).

## Commands

```bash
pnpm install
pnpm dev          # web on :5173, API on :3000 (in-memory demo DB)
pnpm typecheck
pnpm test
pnpm build
pnpm db:generate  # after changing packages/db/src/schema.ts: creates a migration
```

CI (`.github/workflows/ci.yml`) runs typecheck, test and build on every push and PR. Keep it green.

## Rules for every change

- **Tests with every feature.** Business rules get unit tests; API endpoints get an end-to-end test against the in-memory DB with the demo seed (see `apps/api/src/home/home.test.ts`).
- **Permissions are checked on the server.** A parent only sees and changes what belongs to their linked children (`guardian_link.can_receive_info`). Test the "can't see someone else's" case.
- **Record actions** in the `activity` table (actor → action → target).
- **English and French** for every user-facing string (`apps/web/src/i18n.ts`). No hard-coded UI text.
- **Accessible:** real buttons and labels, 44px touch targets, colour never the only signal, WCAG 2.1 AA.
- **Privacy:** collect only what a feature needs. For payments, store only card brand and last 4 digits.
- **Money in cents** (integers). Dates stored with time zone; the school's zone is `America/Toronto`.
- Database changes: edit `schema.ts`, run `pnpm db:generate`, commit the migration. Update `docs/data-model.md` if the model changes.
- When a decision changes, add it to `docs/decisions.md`.

## Why this exists (read this first)

A parent with two children at one school missed parent–teacher interviews: one teacher emailed the booking link, the other only posted it in the Classroom stream between photos. Every design choice should make that impossible: one place for all posts, typed posts, actions shown in **Needs you** per child, and a quiet heads-up. Full story at the top of `docs/user-stories.md`.

## Current state and next steps

Done: project skeleton, full schema, demo seed, first parent home screen (sections, mark done/undo, fees per child, child filter, EN/FR, demo "view as").

Next, in order (see `docs/user-stories.md` and `docs/decisions.md`, 2026-12-08):
1. **New home layout (US-07):** Urgent banner → **Needs you** card (collapsed summary, expands in place) → **Coming up** card (tomorrow first, next 3, "Show N more") → **Class feed** (all posts newest first, action posts marked, child filter). Add feed demo data: a kindergarten child and class (e.g. Mila, JK, Mme Dubois) with photo, video and update posts. Add media fields to `attachment` (see `docs/data-model.md` §6). Use placeholder images, never real photos of children.
2. **Teacher creates a typed post (US-04)**, including the "Make it Action required?" nudge.
3. **Evening heads-up (US-10/US-11):** quiet by default, one combined message, safety alerts always on.
4. **Interview day / per-child actions (US-25)** and **event series (US-24)**.
5. Payments (US-20 to US-22), absences and attendance (US-16 to US-19), messaging (US-13).
