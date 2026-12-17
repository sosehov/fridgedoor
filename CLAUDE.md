# FridgeDoor — guide for Claude Code (and humans)

## What this is

An open-source school platform for Ontario: **class posts, absences, payments and parent–teacher messaging in one place**, replacing the mix of Google Classroom, SchoolMessenger (SafeArrival), SchoolCash Online and email. The core idea: **the most important things first**. Every post has a type (Action required, Event, Info, Photos), and the parent home screen has an Urgent banner above two tabs: **To do** (Needs you, then Coming up: 14 days), where the app always opens, and **Class feed** (Info and Photos posts, newest first). Each item appears in one place only.

It's real software, run with **made-up demo data** until a real school pilots it. Never add real people's data, real schools' private details, or real payment credentials.

Read before larger changes:
- `docs/decisions.md`: what's decided and why (newest first).
- `docs/user-stories.md`: what to build, with acceptance criteria and the build order.
- `docs/data-model.md`: the things in the system and their fields.
- `docs/actors-actions-targets.md`: who does what (parents, teachers, office, admin, system).
- `docs/security-and-privacy.md`: the rules about data and money that must always hold, and what must be done before a real pilot.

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
pnpm dev          # web on :5173, API on :3000 (in-memory demo DB, DEMO_MODE=true)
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
- **If a change touches permissions, payments or personal data,** update `docs/security-and-privacy.md` in the same pull request, with the test that proves each rule.
- Known gaps go in **GitHub issues** (labels `before-pilot`, `cleanup`), not only in a chat. Check open `before-pilot` issues before starting anything pilot-related.

## Why this exists (read this first)

A parent with two children at one school missed parent–teacher interviews: one teacher emailed the booking link, the other only posted it in the Classroom stream between photos. Every design choice should make that impossible: one place for all posts, typed posts, actions shown in **Needs you** per child, and a quiet heads-up. Full story at the top of `docs/user-stories.md`.

## Current state and next steps

Done: project skeleton, full schema, demo seed, parent home screen (US-07: urgent banner, To do tab with Needs you and Coming up, Class feed tab with child filter, "N new" and placeholder media; mark done/undo, fees per child with Skip for optional fees and simulated Pay in demo mode, EN/FR, demo "view as"). Teacher posts (US-04): typed posts to their own classes, date required for actions and events, drafts, the "Make it Action required?" nudge, clickable links for parents. Photos and videos are placeholder drawings in `apps/web/public/demo`; never use real photos of children.

Next, in order (see `docs/user-stories.md` and `docs/decisions.md`, 2026-12-08):
1. **Shared Mark done and "X of Y families done" on My posts** (US-08, US-04 last part): done counts for every guardian of the child (decided 2026-12-17), record "seen" for To do items, count families.
2. **Evening heads-up (US-10/US-11):** quiet by default, one combined message, safety alerts always on.
3. **Interview day / per-child actions (US-25)** and **event series (US-24)**.
4. Payments (US-20 to US-22), absences and attendance (US-16 to US-19), messaging (US-13).
