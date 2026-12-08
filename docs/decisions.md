# Decisions Log

_Newest first. Each entry: what was decided, why, and what it means._

---

## 2026-12-08 — Home screen: to-dos on top, class feed below; quiet notifications

**Home layout** (wireframe "Option B · Feed first"):
- A small **Needs you** card ("3 things need you · Next: …", expands in place), a compact vertical **Coming up** card (tomorrow first, next 3 entries, series folded into one row), then the **class feed**: every post in time order, like Classroom's stream.
- **Why:** the first layout treated everything as a to-do list, pushing the daily photos and updates to the bottom. Parents (especially of kindergarten children) open the app mainly for the feed; deadlines still must never hide. Rejected: two tabs ("To do" | "Class feed"), because parents who only open the feed could ignore the to-do tab.
- Rejected for Coming up: a sideways-scrolling strip, which hides entries and breaks down in busy weeks (e.g. spirit week).

**Notifications: quiet by default.**
- Always on: safety only (closures, emergencies, unexplained absence).
- Optional, asked once during setup: **one** combined evening heads-up, only when something needs the parent tomorrow.
- Never: a notification per post or photo.
- **Why:** many parents dislike being pinged by school apps; too many notifications make people ignore them all.

**Event series** (e.g. spirit week) and **per-child actions on school events** (e.g. interview day: booked / not booked per child).
- **Why:** the story at the top of `user-stories.md`: a parent missed parent–teacher interviews because one teacher emailed the booking link and the other only posted it in the Classroom stream between photos.

---

## 2026-12-03 — Tech stack for the first version

- TypeScript monorepo (pnpm): React + Vite PWA, NestJS API, PostgreSQL.
- **Drizzle ORM** instead of Prisma: same job, no engine download, so tests run anywhere (including CI) with **PGlite**, an in-memory PostgreSQL.
- Simple sign-in first (demo "view as" now, then email + magic links); Keycloak for board sign-in when a real school joins.
- Stripe in test mode for payments in the demo.
- Licence: AGPL-3.0.

## 2026-12-03 — Build a real, standalone, open-source all-in-one platform

**Decision:** Build our own complete system, as **real open-source software**, that does everything itself:
- class posts, updates, events and photos (instead of Google Classroom)
- absence reporting (instead of SchoolMessenger)
- payments for food and events (instead of SchoolCash Online)
- messaging between parents and teachers

It doesn't read data from Google Classroom, SchoolMessenger or SchoolCash.

**Why:**
- Getting data out of the existing apps needs the school board's cooperation, or extra setup by parents (e.g. forwarding emails), which is a real barrier.
- A system that sits on top of the existing apps is limited by what they allow.
- A standalone system shows how it *should* be done, even if schools adopt it in stages.

**Real software, demo data first.** The code is the real thing: built properly, tested, published openly, and installable by any school. What starts as a demo is only **what it runs with**:
1. **Demo stage:** a public demo with a made-up school, families and classes (no real children's data). Payments in a payment company's test mode, so no real money moves. Used to show parents, schools and boards how it works, and to find contributors.
2. **Pilot stage:** one real school (or parent council) uses it, alongside or instead of the old tools. Needs: the school's agreement, a privacy review (MFIPPA), data stored in Canada, and a real payment account in the school's name.
3. **Adoption:** more schools and boards install it, or use a hosted version.

**Users:** Parent, Teacher, Office staff, School admin, plus the system itself (reminders, follow-ups). Students (read-only) and board admins later.

---

## 2026-11-30 — Parents-only hub on top of existing tools _(replaced on 2026-12-03)_

A parents-only app reading school emails (forwarded by the parent) and linking to SchoolCash and SchoolMessenger. Replaced because of the setup barrier for parents and the dependence on other apps.

## 2026-11-25 — Core product idea

Fix what makes today's tools hard for families: important and unimportant posts mixed together, missed dates, posts hard to find, no direct way to reach the teacher, and too many separate apps. Answer: **typed posts**, a **"Needs your attention" home screen**, a calendar with **reminders**, **search**, **in-app messaging**, and absences and payments in the same place. English and French from day one.

## Background: privacy and accessibility (Ontario)

- School boards are covered by **MFIPPA**. Ontario's privacy commissioner has investigated boards' cloud tools over: using student data beyond its purpose, storage outside Canada, weak security, and poor retention and deletion. So: data in Canada (self-host or Canadian cloud region), collect only what's needed, retention and deletion settings, audit log, role-based access, encryption.
- Absence handling follows Ontario's safe-arrival approach (PPM 123): reporting cut-off, office list of unexplained absences, follow-up with families.
- Accessibility: WCAG AA (AODA).
