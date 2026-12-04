# User Stories

_Draft for validation with parents, teachers and office staff: change freely. Status marks: ✅ done, 🔜 next._

## Personas

- **Parent/guardian:** one or more children, possibly in different classes or schools. Mostly on a phone. May prefer French.
- **Teacher:** posts to one or more classes. Wants fewer "did you see my email?" follow-ups.
- **Office staff:** handles attendance, safe arrival and school payments.
- **Student:** later, read-only.

## Priority key

**Must** (MVP), **Should** (MVP if time allows), **Could** (later). ⭐ = first slice: teacher posts with a date → parent sees it on the home screen → reminder the evening before → parent marks it done.

---

## Epic A — Accounts and access

### US-01 ⭐ Parent joins and is linked to their child — Must
**As a** parent, **I want to** create an account from a school invitation and see my child's classes, **so that** I only get information about my own child.
- **Given** the school sent me an invitation (email, or a code on paper) **When** I sign up with it **Then** my account is linked to that child, and I see their classes and nothing else.
- **Given** an invitation is used or expired **Then** I see a clear message and how to contact the office.
- **Given** two guardians are invited for the same child **Then** each has their own account, both linked.
- Sign-up works on a phone in under 3 minutes.
- _Now: demo "view as" stands in for sign-in._

### US-02 ⭐ Staff sign in — Must
**As a** teacher or office staff, **I want to** sign in (later with my board Google or Microsoft account) **so that** I get the right role.
- **Given** I'm staff **When** I sign in **Then** I have the right role (teacher, office, school admin).
- **Given** an account outside the board's domain **Then** no staff access.
- _First slice: simple email login. Board sign-in (Keycloak) later._

### US-03 ✅ Parent with several children — Should
- One combined home screen, each item labelled with the child's name; filter to one child with one tap; children at different schools in one account.

---

## Epic B — Posts

### US-04 ⭐🔜 Teacher creates a typed post — Must
**As a** teacher, **I want to** choose a type for each post, **so that** parents can tell what's important at a glance.
- **When** I create a post **Then** I must choose: **Action required**, **Event**, **Info** or **Photos**.
- **Given** the type is Action required or Event **When** I publish without a date **Then** publishing is blocked and the date field is highlighted.
- I can post to one or more of my classes at once, and only to my own classes.
- I can attach files and images (photos respect photo consent).
- The type shows as a label and colour; colour is never the only signal.
- **Given** I publish **Then** parents in those classes see it immediately.
- I can save a draft; drafts are never shown to parents.

### US-05 Teacher pins a post — Should
- Up to 3 pinned posts per class, shown at the top of the class until unpinned.

### US-06 Teacher changes a date — Must
- **Given** I change the date on an Action or Event post **Then** calendars and reminders update.
- Parents get one "Date changed" notification showing old and new date; the post shows "Updated".

---

## Epic C — Home screen and calendar

### US-07 ✅ "Needs your attention" home screen — Must
- Sections in order: **Urgent** (only if any), **Action required** (by due date, overdue flagged), **Coming up** (events in 14 days), **Everything else** (newest first), **Done**.
- **Given** no open actions **Then** "You're all caught up".
- Each item shows the child, the class, the type, the date (and amount for payments).

### US-08 ✅ Parent marks an action as done — Must
- **Mark done** moves the item to Done and stops its reminders; **Undo** brings it back.
- Done status is per guardian for now (see open question 3).

### US-09 Calendar view and subscribing — Must
- One calendar: school events, class events, due dates, by child; month and list views.
- A private iCal link for Google Calendar and Apple Calendar; can be reset. Changes appear on the next sync.

---

## Epic D — Notifications

### US-10 ⭐🔜 Reminder before a deadline — Must
- **Given** an Action is due tomorrow (or an Event is tomorrow) and isn't marked done **Then** I get a reminder at my chosen time (default 6 p.m. the day before) by email and/or push.
- The reminder links straight to the item.
- **Given** it was marked done, paid, or its date changed **Then** the old reminder isn't sent.
- Nothing is sent between 9 p.m. and 7 a.m.

### US-11 Notification settings and digest — Must
- Defaults: Action and Event: immediately. Info and Photos: daily digest.
- Options per type: immediately, daily digest, weekly digest, off. **Action required and urgent can't be turned off.**
- The digest lists only unseen items, and isn't sent if there's nothing new.

---

## Epic E — Search

### US-12 Find a post — Must
- Search titles, text and attachment names; filter by child, class, type, date range, has attachment.
- Results only include what I'm allowed to see. A "Files" view lists every attachment in a class.

---

## Epic F — Messaging

### US-13 Parent messages the teacher — Must
- From a class or a post, "Message teacher" starts a conversation linked to my child.
- The teacher is notified; I can see when it's been read. Text and attachments.
- Admins can access conversations under school policy; users are told up front.

### US-14 Teacher office hours and auto-reply — Should
- Office hours and auto-reply; parents see "Usually replies within …"; teacher notifications held outside office hours.

### US-15 Teacher messages all parents in a class — Should
- Replies come back as private 1-to-1 conversations, not reply-all.

---

## Epic G — Absences (replaces SchoolMessenger SafeArrival)

### US-16 Parent reports an absence — Must
- Full day, late arrival (expected time), early departure, or several days; reason from a short list; optional note.
- Today or future dates. Same-day reports close at the **school's cut-off time**; after that, show the school's phone number.
- Confirmation on screen and by email; shown in the child's history; future reports can be cancelled.
- Teacher and office see it immediately; the parent sees when they've seen it.

### US-17 Office sees unexplained absences — Must
- A morning list of students marked absent with no parent report: student, class, guardian contacts, status (not contacted, contacted, resolved).
- Resolve with a note; every change is recorded in the activity log.

### US-18 Automatic follow-up — Should
- At a school-set time, guardians of unexplained absences get a push and email asking them to explain; their answer updates the office list.
- Still unresolved after a set time → flagged for the office to call.

### US-19 Teacher takes attendance — Must
- For each class and day: everyone present by default; mark absent or late with one tap.
- Students with a parent report are already marked, with the reason.

---

## Epic H — Payments (replaces SchoolCash Online)

### US-20 Office creates something to pay for — Must
**As** office staff, **I want to** create a fee item, **so that** families can pay online.
- Title, description, price, due date, category (food, trip, donation, supplies, other).
- Optional choices (e.g. "Flavour: Butter / Cheddar"), with optional price changes per choice.
- Choose who it's for: the whole school, a grade, a class, or specific students.
- Save as draft or open it. When opened, parents of those students see it under Action required, once per child.
- "Price may vary" can be shown when choices change the price.

### US-21 Parent pays — Must
**As a** parent, **I want to** pay for one or more items for one or more children at once, **so that** it's quick.
- From the home screen, **Pay** opens the item: choose options for each child, add to the cart.
- The cart shows each line (item, child, options, amount) and the total.
- Checkout with a card (Stripe; **test mode** in the demo). Only the card brand and last 4 digits are stored.
- **Given** payment succeeds **Then** I see a receipt (number, items, children, options, amounts, date) and get it by email; the items leave Action required; their reminders stop.
- **Given** payment fails **Then** I see why, and nothing is marked paid.
- I can see past receipts.

### US-22 Office sees who has paid — Must
- For each fee item: who has paid (child, class, options, amount, date) and who hasn't; totals.
- Export to a spreadsheet (CSV).
- Office can mark a child as paid by cash or cheque, with a note (recorded in the activity log).

### US-23 Refunds — Could
- Office refunds a payment fully or partly, with a reason; the parent is notified.

---

## Rules for every story (non-functional)

- **Languages:** English and French throughout.
- **Accessibility:** WCAG 2.1 AA; automated checks in CI plus manual screen-reader checks on key flows.
- **Privacy:** data in Canada, role-based access, activity log, configurable retention and deletion; collect only what's needed.
- **Mobile first:** every Must story works on a phone browser; installable (PWA).
- **Performance:** home screen under 2 seconds on a typical 4G connection.

## Open questions

1. **Attendance:** do teachers take attendance in a board system? For the demo and pilot we take it ourselves (US-19).
2. **Invitations:** what contact data can a school share for invitations, and with what consent?
3. **Shared "done":** should marking done apply to both guardians, or each separately?
4. **Custody restrictions:** how does the school record guardians who mustn't receive information?
5. **Urgent messages:** should parents have an "urgent" option that goes to the office?
6. **Students:** accounts in the MVP, or parents and staff first?
7. **Photos:** how is photo consent tracked today?

## Build order

1. ✅ Skeleton, schema, demo data, parent home screen, mark done.
2. 🔜 US-04 teacher posts (with US-02 simple staff login or demo "view as").
3. 🔜 US-10 evening-before reminders.
4. US-20 to US-22 payments.
5. US-16 to US-19 absences and attendance.
6. US-13 messaging. Then calendar, search, settings.

**Demo script:** a teacher posts "Field trip form due Friday" (Action required) → the parent sees it at the top of their home screen → a reminder arrives Thursday at 6 p.m. → the parent marks it done → it moves to Done.
