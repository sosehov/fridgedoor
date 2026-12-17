# Decisions Log

_Newest first. Each entry: what was decided, why, and what it means._

---

## 2026-12-17 — Mark done counts for every guardian of the child

- **Decided:** when one guardian marks an action done, it's done for every guardian of that child, like Skip and Pay. Undo undoes it for all of them. The activity log records which guardian did it. This answers open question 3 in `docs/user-stories.md`.
- **Why:** an action is about the child (book the interview, sign the form), not about one parent. If it stays in the other parent's To do, they may do it twice, or learn to ignore the list. It also makes "X of Y families done" (US-04) count a family once.
- **Means:** built in the next PR, together with "X of Y families done", using the family definition in US-04 (guardians linked through shared children; only guardians who may receive information count). Until then, done is per guardian.

---

## 2026-12-16 — Teacher posts: the nudge asks rather than misses; links are clickable

- **The nudge errs on the side of asking.** An Info or Photos post with a link, or with a whole word like "book", "sign up", "form", "pay", "due" (or French "réservez", "inscription", "formulaire", "payer", "date limite"…) asks "Make it Action required?". A needless question costs one tap; a missed booking is what this app exists to prevent. Whole words only, so "Facebook" and "uniform" don't trigger it. Each time a teacher answers "No", it's recorded, so we can tune the words with real use.
- **Action due dates are a day, not a time:** due by 11:59 p.m. school time. Events have a time or are all day.
- **Drafts may be unfinished** (no date, no class), but always have a type and title. Publishing needs everything.
- **Teachers can't edit published posts yet.** Changing a date must tell parents and move reminders (US-06), so it comes with that story.
- **Links:** `http(s)` links in post text are clickable for parents, open in a new tab, and the text is never treated as HTML. Post messages now show in Needs you and Coming up too (Coming up folds them under "Details"), so a booking link in an action post is one tap away. Before, only the title showed there.
- **"X of Y families done" waits for the next PR:** "seen" isn't recorded for action posts yet, and a family must be defined (guardians linked through their children). See US-04 and the 2026-12-17 entry.

---

## 2026-12-16 — Demo mode is off unless turned on

- **Decided:** demo mode (act as any user without a password, pretend payments) is on only when `DEMO_MODE=true` exactly. Missing, empty or anything else means off. `pnpm dev` turns it on.
- **Why:** before, it was on unless set to `false`, so a forgotten setting on a real server would have let anyone act as any parent. A safety setting should fail closed.
- **Means:** `pnpm start` and deployed servers refuse demo users unless `DEMO_MODE=true` is set on purpose. Never set it with real data. (Issue #2; `docs/security-and-privacy.md` §1.)

---

## 2026-12-14 — Each item in one place; optional fees can be skipped; demo payments

- **Each item appears in exactly one place:** action posts and fees in **To do**, events in **Coming up**, Info and Photos posts in the **class feed**, urgent items in the banner. Done actions and skipped fees go to folded **Done** and **Skipped** lists in To do, with Undo. **Why:** an action that also shows in the feed looks like just another post there, and seeing it twice blurs what still needs doing. This replaces "action posts and events appear twice" (2026-12-11).
  - Consequence: a booking link posted as *Info* would only be in the feed, the original failure. The "Make it Action required?" nudge (US-04) is what prevents that, so it comes next.
  - Events further ahead or already past are not on the home screen; the calendar (US-09) will show them.
- **Fees are required or optional** (`fee_item.required`, default required). Optional ones (Popcorn Fridays, Gift of Giving) can be **skipped** per child, undoably, recorded in the activity log and kept in `fee_skip` so the office can later see who skipped (US-22). Required ones (a class trip) can't. Fees never have "Mark done": they're paid or skipped. A skip is per child and shared by the child's guardians, like a payment.
- **Demo payments:** in demo mode, Pay simulates a successful payment (processor `demo`, receipt `DEMO-…`, no card details at all). Outside demo mode the endpoint doesn't exist. Stripe test mode replaces it in US-21.

## 2026-12-11 — Home screen details

- **The child filter changes only the class feed.** The To do tab always shows every child. **Why:** a filter left on one child must never hide another child's deadline.
- ~~Action posts and events appear twice: in the To do tab and in the feed.~~ Replaced on 2026-12-14: each item appears in one place.
- **"Today" and "tomorrow" follow the school's time zone** (`America/Toronto`), not the server's or the phone's.
- **Photos and videos have a description** (`attachment.alt_text`) for screen readers. Teachers will need a way to write it in US-04.
- Links and buttons for features that don't exist yet (Calendar, Message teacher, Book) are left out until they do.

## 2026-12-08 — Home screen: two tabs, "To do" first; quiet notifications

**Home layout** (wireframe "Option A · Two tabs", chosen 2026-12-14):
- The **urgent banner** sits above both tabs and is never hidden.
- **To do** tab: the full **Needs you** list, then a compact vertical **Coming up** list (tomorrow highlighted, next 3 entries, series folded into one row). Its badge counts what needs the parent and turns red (with "!") when something is due by tomorrow.
- **Class feed** tab: updates and photos in time order, like Classroom's stream, with the child filter (actions and events live in To do since 2026-12-14). Its label shows how many posts are new since the parent last opened it.
- **To do is always the tab the app opens on**, so actions and coming-up dates can't be missed. The feed is one tap away, and when nothing needs the parent, To do says so and offers **See the class feed (N new)**.
- **Why:** parents (especially of kindergarten children) open the app mainly for the feed, but deadlines must never hide. Opening on To do every time puts deadlines first without burying the feed; the "N new" count and the caught-up button keep the feed one tap away.
- History: on 2026-12-08 we first chose a single screen ("Option B · Feed first": a small Needs you card and a Coming up card above the feed), worried that parents who only open the feed would ignore a To do tab. It was built on 2026-12-11 and replaced on 2026-12-14: opening on To do every time answers that worry, and gives the full list room instead of folding it into a summary.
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
