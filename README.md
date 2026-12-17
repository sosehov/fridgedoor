# FridgeDoor

**An open-source school platform for Ontario families, teachers and school offices.**
Class updates, events and photos, absence reporting, school payments and parent–teacher messages, in one place, with the most important things first.

Today, Ontario families juggle several tools: Google Classroom for class posts, SchoolMessenger for absences, SchoolCash Online for payments, and email for everything else. Important dates get buried among photos and newsletters. FridgeDoor shows what needs doing, what's coming up, and everything else, in that order.

> **Status: early development.** The live demo uses a made-up school and families. No real student data.

## What works today

- **Parent home screen:** an urgent banner above two tabs. **To do** (where the app always opens): everything that needs the parent, overdue first, then "Coming up" (next 14 days, tomorrow highlighted). **Class feed**: class updates, photos and video previews, with a count of new posts.
- **Mark done / undo** for action posts.
- **Fees per child** (e.g. Popcorn Fridays, $18.00): **Pay** (simulated in demo mode, with a receipt) and, for optional fees, **Skip** with Undo.
- **Teachers post** to their own classes: Action required (with a due date), Event, Info or Photos, as a draft or published right away. A post that looks like it asks parents to do something, but is marked Info, asks "Make it Action required?".
- **Web links** in posts are clickable for parents.
- **Filter the feed by child**; **English and French**.
- **Demo mode:** switch between demo users (parents, teachers, office).

## Planned next

1. Mark done counts for both parents of a child, and teachers see how many families have done or seen each action post.
2. Reminders the evening before (email and push).
3. Payments (Stripe test mode) with receipts.
4. Absence reporting, teacher attendance, and the office follow-up list.
5. Parent–teacher messaging.

## Run it locally

You need **Node.js 22+** and **pnpm** (`corepack enable`).

```bash
pnpm install
pnpm dev
```

- Web app: http://localhost:5173
- API: http://localhost:3000/api/health

With no database configured, the API starts an **in-memory database filled with demo data**, so nothing else is needed.

`pnpm dev` also turns on **demo mode** (`DEMO_MODE=true`), which lets you switch between demo users without a password. Demo mode is **off unless `DEMO_MODE` is exactly `true`**, so `pnpm start` and any server refuse demo users unless you set it on purpose. Never turn it on with real data.

### With a real database (optional)

```bash
docker compose up -d        # PostgreSQL, Redis, Mailpit
cp .env.example .env
export $(grep -v '^#' .env | xargs)   # skips comment lines
pnpm db:migrate
pnpm db:seed
pnpm dev
```

## Project layout

| Folder | What's inside |
|---|---|
| `apps/web` | The web app (React + Vite, installable as a PWA) |
| `apps/api` | The API server (NestJS) |
| `packages/db` | Database schema, migrations and demo data (Drizzle ORM, PostgreSQL) |
| `packages/shared` | Code shared by both, e.g. how the home screen is sorted |
| `docs` | Product and design documents |

## Checks

```bash
pnpm typecheck
pnpm test
pnpm build
```

The same checks run on every push and pull request (GitHub Actions).

## Principles

- **Privacy first.** Built for Ontario's privacy law (MFIPPA): data stored in Canada, only what's needed, full history of who did what.
- **Accessible.** WCAG 2.1 AA; usable by keyboard and screen reader.
- **Bilingual.** English and French everywhere.
- **Phone first, desktop friendly.**

## Licence

[GNU AGPL-3.0](LICENSE). You can use, change and host it freely; if you run a modified version for others, you must share your changes.
