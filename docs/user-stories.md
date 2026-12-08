# User Stories

_Draft for validation with parents, teachers and office staff: change freely. Status marks: ✅ done, 🔜 next._

## The story that started this

A parent has two children at the same school. The principal emails that next Friday is parent–teacher interview day. The older child's teacher emails a link to book an interview. The kindergarten teacher doesn't send emails: they only post in the Google Classroom stream, and the booking link is posted there, between photos and videos of the day. The parent waits for an email that never comes, and misses the interviews.

What failed, and what this platform must do instead:

| What failed | What we do |
|---|---|
| Two teachers, two channels, same school | **One place for every teacher's posts.** No need to know each teacher's habits. |
| The one thing to act on looked like every photo post | **Typed posts.** A booking link is *Action required* with a deadline, shown in the **Needs you** card, not only in the feed (US-04, US-07). |
| Teachers can mislabel | **A nudge:** a post with a link and words like "book", "sign up", "register", "form" or "pay" marked *Info* asks "Make it Action required?" (US-04). |
| Nothing connected the school event to each child | **Per-child status on school events:** "Interviews Fri · Ava: booked ✓ · Mila: not booked yet" (US-25). |
| No heads-up before booking closed | **One quiet evening heads-up** when something is due tomorrow (US-10). |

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
- **Nudge:** **Given** I choose *Info* or *Photos* **and** the post contains a link or words like "book", "sign up", "register", "form", "permission", "pay" or "due" **When** I publish **Then** I'm asked "Looks like parents need to do something. Make it Action required?" with *Yes, add a date* / *No, publish as is*. (English and French keywords.)

### US-05 Teacher pins a post — Should
- Up to 3 pinned posts per class, shown at the top of the class until unpinned.

### US-06 Teacher changes a date — Must
- **Given** I change the date on an Action or Event post **Then** calendars and reminders update.
- Parents get one "Date changed" notification showing old and new date; the post shows "Updated".

---

## Epic C — Home screen and calendar

### US-07 🔜 Home screen: to-dos on top, class feed below — Must
_Revised 2026-12-08 (wireframe "Option B · Feed first"). The first version (sections in a list, ✅ built) is replaced by this layout._

**As a** parent, **I want** to see at a glance what needs me, and then browse the class feed like a timeline, **so that** I never miss a deadline but can still enjoy the daily photos and updates.

From top to bottom:
1. **Urgent** banner, only if any (closure, emergency, unexplained absence).
2. **Needs you** card: "3 things need you · Next: Popcorn Fridays, due tomorrow". Tap **Show all** to open the list in place, each with its button (**Pay**, **Mark done**, **Book**). **Hide** folds it. When empty: "You're all caught up" (one line).
3. **Coming up** card, vertical:
   - **Tomorrow** highlighted first.
   - Only the next **3** entries; **Show N more** opens the rest in place; **Calendar** link to the full calendar.
   - **Event series** (e.g. spirit week) take one row: "Dec 14–18 · Spirit week · 5 theme days"; tap **Themes** to see each day (US-24).
   - School events with per-child actions show each child's status (US-25).
4. **Class feed:** every post, newest first: updates, photos, videos, and action posts too (marked "Action required" with their due date), so the feed is the complete timeline. Filter by child. Each post: teacher, child and class, time, text, media, "Message teacher".

- The **Needs you** and **Coming up** cards never grow beyond a few lines, so the feed keeps most of the screen.
- Each item always shows which child it's for.

### US-08 ✅ Parent marks an action as done — Must
- **Mark done** moves the item to Done and stops its reminders; **Undo** brings it back.
- Done status is per guardian for now (see open question 3).

### US-09 Calendar view and subscribing — Must
- One calendar: school events, class events, due dates, by child; month and list views.
- A private iCal link for Google Calendar and Apple Calendar; can be reset. Changes appear on the next sync.

---

## Epic D — Notifications

_Principle (decided 2026-12-08): **quiet by default.** Many parents dislike school apps pinging them, and too many notifications make people ignore all of them._

### US-10 ⭐🔜 Evening heads-up — Must
**As a** parent, **I want** at most one short message the evening before something needs me, **so that** I don't miss it, without being pestered.
- **During setup**, one question: "Want a heads-up the evening before something's due?" **Yes / No.** Changeable any time in settings.
- **Given** I said yes **and** something needs me tomorrow (an action or payment due, an event or theme day) **Then** I get **one** combined message at my chosen time (default 6 p.m.): "Tomorrow: Crazy hair day (Mila) · Popcorn payment due (Ava)". Push if the app is installed, otherwise email.
- **Given** nothing needs me tomorrow **Then** nothing is sent.
- **Given** an item was marked done, paid, or its date changed **Then** it's left out.
- Nothing is sent between 9 p.m. and 7 a.m. The message links to the home screen.

### US-11 Notification settings — Must
- **Always on (safety only):** school closures and emergencies; "your child was marked absent and we don't know why". These are rare.
- **Optional:** the evening heads-up (US-10), and its time.
- **Off by default, optional:** a weekly summary of the class feed.
- **Never:** a notification for each new post, photo or update. They wait in the feed.
- _To check in parent interviews: "Would you want an evening heads-up, or would you rather just check the app?" The answer decides the default for the setup question._

### US-24 Event series (e.g. spirit week) — Should
**As** office staff or a teacher, **I want to** create several related days at once, **so that** parents see one tidy entry instead of five posts.
- Create a series: title ("Spirit week"), dates, and a short note per day ("Mon: Pyjama day", "Tue: Crazy hair day"…), audience (school, grade, class).
- Parents see **one row** in Coming up, with the themes one tap away; the evening heads-up names the next day's theme.
- Changing one day updates that day only and notifies once ("Thu changed: Sports jersey → Holiday colours").

### US-25 Per-child actions on a school event (e.g. interview day) — Must
**As a** parent of several children, **I want** a school event to show what I still need to do for each child, **so that** I don't miss one because their teachers use different habits.
- The office creates the event ("Parent–teacher interviews · Fri Dec 18 · no school").
- Each teacher adds their class's action to it ("Book your interview by Wed", with the booking link or, later, built-in times).
- Parents see on the event, and in **Needs you**: "Interviews Fri · Ava: booked ✓ · Mila: book by Wed".
- **Given** a class has no action yet **Then** the parent sees "Mila: details coming from Mme Dubois", and the office sees which classes haven't posted.
- _Later (Could): built-in interview booking: teachers open time slots; parents pick one per child, with sibling slots placed back to back where possible._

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

1. ✅ Skeleton, schema, demo data, parent home screen (first version), mark done.
2. 🔜 US-07 new home layout (Needs you card, Coming up card, class feed) with feed demo data: photos, videos, kindergarten class.
3. 🔜 US-04 teacher posts, including the "Make it Action required?" nudge.
4. 🔜 US-10 evening heads-up (quiet by default) and US-11 settings.
5. US-25 per-child actions on school events; US-24 event series.
6. US-20 to US-22 payments.
7. US-16 to US-19 absences and attendance.
8. US-13 messaging. Then calendar and search.

**Demo script:** the office posts "Parent–teacher interviews · Fri, no school". Ms. Chen (Grade 3) and Mme Dubois (kindergarten) each post "Book your interview by Wed", Mme Dubois's between a photo post and a video → the parent sees "Interviews Fri · Ava: book by Wed · Mila: book by Wed" in **Needs you** → books Ava's → "Ava: booked ✓ · Mila: book by Wed" → Tuesday evening, one heads-up: "Tomorrow: book Mila's interview" → books it.
