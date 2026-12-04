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

## Current state and next steps

Done: project skeleton, full schema, demo seed, parent home screen (sections, mark done/undo, fees per child, child filter, EN/FR, demo "view as").

Next, in order (see `docs/user-stories.md`):
1. Teacher creates a typed post (US-04): date required for actions and events; posts to one or more classes.
2. Evening-before reminders (US-10).
3. Payments with Stripe test mode, receipts, office paid/unpaid report.
4. Absence reports, teacher attendance, office follow-up list (US-16 to US-18).
5. Parent–teacher messaging (US-13).
