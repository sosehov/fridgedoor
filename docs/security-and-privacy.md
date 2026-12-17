# Security and privacy

What this platform promises about families' data and money, how each promise is kept, and where it's tested. **Every rule here must stay true.** If a change touches permissions, payments or personal data, update this file in the same pull request.

Status marks: ✅ in place and tested · 🟡 in place, not tested · ❌ not yet (see "Before a real pilot").

## 1. Who can see what

| Rule | How | Status | Tested in |
|---|---|---|---|
| A parent sees only their own children's posts, fees and alerts. | Every query starts from the parent's `guardian_link` rows (`apps/api/src/children.ts`). | ✅ | `apps/api/src/home/home.test.ts`: "shows another family only their own children's items" |
| A guardian marked `can_receive_info = false` (e.g. a custody restriction) sees nothing about that child. | `childrenOf()` filters on `can_receive_info`. | ✅ | "shows nothing about a child when the guardian may not receive information" |
| Drafts, and posts for other classes, are never shown. | Only `published` posts whose audience is the child's class or whole school. | ✅ | "never shows drafts or posts for classes her children are not in" |
| An unexplained-absence alert reaches only that child's family. | Follow-ups are looked up by the parent's children. | ✅ | "shows an unexplained absence as urgent, only to that child's family" |
| A parent can't change anything on a post they can't see (mark done, mark seen). | The server checks the post is visible to them first; otherwise "not found" or ignored. | ✅ | "refuses to mark done a post the parent cannot see", "ignores posts the parent cannot see" |
| Teachers post only to classes they teach (`teaching_assignment`). One class that isn't theirs refuses the whole post, and nothing is saved. Parents and office can't use the teacher endpoints. | `TeacherPostsService.classes()` and `check()` in `apps/api/src/posts/`. | ✅ | `apps/api/src/posts/teacher-posts.test.ts`: "refuses a post to a class the teacher does not teach, and saves nothing", "refuses parents and the office" |
| A teacher sees and changes only their own posts. Someone else's draft answers "not found". Published posts can't be changed yet (US-06). | Posts are looked up by `author_user_id`. | ✅ | "can only be changed or published by their author", "once published, are not changed here" |
| Teachers can't make a post urgent, whole-school or set its status. The server ignores those fields. | The controller reads only the post fields. | ✅ | "ignores settings teachers cannot choose" |
| The server re-checks every post rule (type, title, date required for actions and events, lengths). | `postProblems()` in `packages/shared/src/posts.ts`, used by the form and the server. | ✅ | "blocks publishing an Action required or Event without a date" |
| Post text is never shown as HTML. Only `http://` and `https://` links become clickable, opening in a new tab with `rel="noopener noreferrer"`. Links hiding a user name before the host are not linked. | `splitLinks()` in `packages/shared/src/links.ts`; `LinkedText` in the web app writes text, never HTML. | ✅ | `packages/shared/src/links.test.ts`, `apps/web/src/LinkedText.test.tsx` |
| Requests must say who is making them. | Demo mode: the `X-Demo-User` header; without it the request is refused. Real sign-in replaces this (see ❌ below). | ✅ | "rejects requests without a demo user" |
| Demo mode is off unless `DEMO_MODE=true` (exactly). Off, the `X-Demo-User` header is refused, and demo users and pretend payments answer "not found". Only `pnpm dev` turns it on. | `configFromEnv()` in `apps/api/src/config.ts`; `apps/api/src/dev.ts` for `pnpm dev`. | ✅ | `apps/api/src/demo-mode.test.ts` |

## 2. Money

| Rule | How | Status | Tested in |
|---|---|---|---|
| A parent can pay for or skip a fee only for their own child, and only if `guardian_link.can_pay` is on. | `FeesService.findPayable()` checks both. | ✅ | "refuses to skip or pay for someone else's child", "refuses when the guardian may not pay for this child" |
| Required fees can't be skipped, even by calling the API directly. | The server refuses; the button is also hidden. | ✅ | "refuses to skip a required fee" |
| **The server decides the price.** The browser sends only the chosen options (e.g. Flavour: Butter), never an amount. | Price = fee price + the price change of each chosen option, computed in `priceChange()`. | ✅ | "needs a valid choice for each required option" |
| Unknown options or choices, and missing required ones, are refused. | `priceChange()` validates every option. | ✅ | "needs a valid choice for each required option" |
| A payment is saved all or nothing: order, order line, payment and activity record together. A failure can't leave half a payment. | One database transaction in `FeesService.payDemo()`. | 🟡 | By design; no test forces a failure mid-way. |
| No card details are stored except card brand and last 4 digits (and none at all for demo payments). | The `payment` table has no column for a card number or address. | ✅ | `packages/db/src/seed.test.ts` |
| The pretend payment exists only in demo mode. Outside it the endpoint answers "not found". | `FeesController.pay()` checks `demoMode`. | ✅ | "is not available outside demo mode" |
| **No double charges:** pressing Pay twice at once must charge once. | Not yet: see "Before a real pilot". Required by US-21. | ❌ | |

## 3. Personal data

| Rule | How | Status |
|---|---|---|
| Demo data is made up. No real people, schools' private details, or real photos of children. | Seed in `packages/db/src/seed.ts`; placeholder drawings in `apps/web/public/demo`. | ✅ |
| Photos and videos have a text description for screen readers. | `attachment.alt_text`. | ✅ |
| Every action is recorded: who did what to which thing. | `activity` table (actor → action → target). | ✅ (for actions built so far) |
| Data stored in Canada; retention and deletion settings; encryption at rest. | Hosting and settings, for the pilot. | ❌ |

## 4. Before a real pilot (must be done before any real family uses it)

These are tracked as GitHub issues with the label **before-pilot**. Tick them here when closed.

- [x] **Demo mode off unless explicitly turned on.** ~~Today `DEMO_MODE` is on unless set to `false`.~~ Done (#2): on only when `DEMO_MODE=true`, which `pnpm dev` sets. Otherwise a forgotten setting would let anyone act as any user and use pretend payments. Tested in `apps/api/src/demo-mode.test.ts`.
- [ ] **Real sign-in** (US-01, US-02) replaces the `X-Demo-User` header.
- [ ] **No double charges** (US-21): a database rule against two paid lines for the same fee and child, plus Stripe's idempotency key; the second attempt shows "Already paid".
- [ ] **Hosting in Canada**, encryption at rest, backups, retention and deletion settings (MFIPPA).
- [ ] **Privacy impact assessment** pack for the school or board.
- [ ] Accessibility check (WCAG 2.1 AA) with a screen reader on the main flows.

## 5. Smaller follow-ups (not blocking)

- [ ] **Activity log noise:** every time a parent opens the class feed, a "marked_seen" row is written. Harmless, but noisy with real use. Options: don't log "seen" at all (it's not a meaningful action), or log at most once per parent per day. Tracked as a GitHub issue (label **cleanup**).
- [ ] **Test the all-or-nothing payment save** (§2, 🟡): make one of the inserts fail and check nothing was saved.

## 6. Review log

Short notes from each review, newest first.

### PR #1 — Parent home screen: tabs, fee skip, demo pay (merged 2026-12-16)
- Checked: typecheck, 65 tests (also in UTC) and build pass; permissions and payment rules in §1–§2 verified in the code and tests.
- Found: demo mode on by default (→ §4); activity row on every feed open (→ §5).
