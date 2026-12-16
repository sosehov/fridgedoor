# Data Model

_Implemented in `packages/db/src/schema.ts`. Who does what to these things is in `actors-actions-targets.md`._

**Covers:** class posts (instead of Google Classroom), absences (instead of SchoolMessenger), payments (instead of SchoolCash Online), and messaging, for parents, teachers and office staff.

## 1. The nouns, grouped

**School structure**
- **Board:** a school board.
- **School:** e.g. "Maple Grove Public School" (demo).
- **School year:** e.g. 2026/2027. Fees and classes belong to a year.
- **Class:** a homeroom or course, e.g. "Grade 3 · Room 12".

**People**
- **User:** anyone who logs in (parent, teacher, office staff, admin, later students).
- **Role:** what a user can do at a school (teacher, office, school admin). One person can have several, e.g. a teacher who is also a parent.
- **Student:** the child's school record. Students don't log in at first.
- **Guardian link:** connects a parent (user) to a student, with permissions.
- **Teaching assignment:** connects a teacher to a class.
- **Enrollment:** connects a student to a class.

**Posts (replaces Google Classroom)**
- **Post:** something a teacher or the office publishes. Its type is Action required, Event, Info or Photos.
- **Post audience:** which classes (or the whole school) see it.
- **Attachment:** a file or photo on a post or message.
- **Post status per guardian:** seen, done.

**Absences (replaces SchoolMessenger SafeArrival)**
- **Absence report:** a parent saying their child will be absent, late or leaving early.
- **Attendance entry:** the teacher's record for the day (present, absent, late).
- **Absence follow-up:** an absence with no report, which the office must check.

**Payments (replaces SchoolCash Online)**
- **Fee item:** something to pay for, e.g. "Popcorn Fridays 2026/2027", $18.00.
- **Fee option:** a choice on an item, e.g. "Flavour: Butter / Cheddar".
- **Fee assignment:** which students the item is for (class, grade, school, or individual students).
- **Order:** a parent's checkout: one or more items for one or more children.
- **Order line:** one item, for one child, with the chosen options.
- **Payment:** the money part: processor reference, status, receipt number.

**Messaging**
- **Conversation:** a thread, usually a parent with a teacher, about a student.
- **Message:** one message in a conversation.

**Notifications and calendar**
- **Notification:** something sent to a user (push, email), e.g. a reminder or urgent alert.
- **Notification setting:** a user's choices per type.
- **Calendar feed:** a private calendar link.

**History**
- **Activity:** one row for every action, in the form actor → action → target.

## 2. Relationships at a glance

How to read a line: `BOARD ||--o{ SCHOOL : runs` means "one board runs zero or more schools; each school belongs to exactly one board". `||` = exactly one, `o|` = zero or one, `o{` = zero or more, `|{` = one or more. The symbol next to each thing says how many of that thing.

```mermaid
erDiagram
    BOARD ||--o{ SCHOOL : runs
    SCHOOL ||--o{ SCHOOL_YEAR : has
    SCHOOL_YEAR ||--o{ CLASS : has
    SCHOOL ||--o{ STUDENT : enrolls
    USER ||--o{ ROLE : has
    SCHOOL ||--o{ ROLE : grants
    USER ||--o{ GUARDIAN_LINK : "is guardian in"
    STUDENT ||--o{ GUARDIAN_LINK : "has guardians"
    USER ||--o{ TEACHING_ASSIGNMENT : teaches
    CLASS ||--o{ TEACHING_ASSIGNMENT : "taught by"
    STUDENT ||--o{ ENROLLMENT : "is in"
    CLASS ||--o{ ENROLLMENT : includes

    USER ||--o{ POST : writes
    POST ||--o{ POST_AUDIENCE : "shown to"
    CLASS ||--o{ POST_AUDIENCE : sees
    POST ||--o{ ATTACHMENT : has
    POST ||--o{ POST_STATUS : "seen or done by"
    USER ||--o{ POST_STATUS : marks

    STUDENT ||--o{ ABSENCE_REPORT : "reported for"
    USER ||--o{ ABSENCE_REPORT : reports
    STUDENT ||--o{ ATTENDANCE_ENTRY : has
    STUDENT ||--o{ ABSENCE_FOLLOWUP : "may need"

    SCHOOL_YEAR ||--o{ FEE_ITEM : offers
    FEE_ITEM ||--o{ FEE_OPTION : has
    FEE_ITEM ||--o{ FEE_ASSIGNMENT : "assigned to"
    USER ||--o{ ORDER : places
    ORDER ||--o{ ORDER_LINE : contains
    FEE_ITEM ||--o{ ORDER_LINE : "bought in"
    STUDENT ||--o{ ORDER_LINE : "bought for"
    ORDER ||--o| PAYMENT : "paid by"

    CONVERSATION ||--o{ MESSAGE : contains
    USER ||--o{ CONVERSATION_MEMBER : "takes part in"
    CONVERSATION ||--o{ CONVERSATION_MEMBER : has
    STUDENT ||--o{ CONVERSATION : "is about"

    USER ||--o{ NOTIFICATION : receives
    USER ||--o{ NOTIFICATION_SETTING : sets
```

## 3. Tables and fields

`id` (UUID), `created_at` and `updated_at` are on every table. Money is stored in cents (1800 = $18.00).

### School structure
| Table | Key fields |
|---|---|
| **board** | name, short_name, province |
| **school** | board_id, name, type (`elementary`, `secondary`), office_phone, address, timezone, **absence_cutoff_time** (e.g. 09:30), languages (`en`, `fr`) |
| **school_year** | school_id, label ("2026/2027"), starts_on, ends_on, is_current |
| **class** | school_year_id, name ("Grade 3 · Room 12"), grade, kind (`homeroom`, `course`), room |

### People
| Table | Key fields |
|---|---|
| **user** | email (unique), name, phone, language, password_hash or SSO login, status (`invited`, `active`, `disabled`) |
| **role** | user_id, school_id, role (`teacher`, `office`, `school_admin`), office_hours (json), auto_reply |
| **student** | school_id, first_name, last_name, preferred_name, grade, photo_consent |
| **guardian_link** | user_id, student_id, relationship, **can_receive_info** (custody restrictions), can_report_absence, can_pay, is_primary_contact |
| **teaching_assignment** | user_id, class_id, is_lead |
| **enrollment** | student_id, class_id, starts_on, ends_on |

### Posts
| Table | Key fields |
|---|---|
| **post** | school_id, author_user_id, type (`action`, `event`, `info`, `photos`), title, body, **due_at** (required for `action`), **starts_at / ends_at** (required for `event`), all_day, pinned, urgent (office only: closures, emergencies), status (`draft`, `scheduled`, `published`, `archived`; enum `post_state`), publish_at, published_at, fee_item_id (optional) |
| **post_audience** | post_id, class_id **or** whole_school |
| **attachment** | owner_type (`post`, `message`), owner_id, filename, content_type, size, storage_key, **alt_text** (describes a photo or video for screen readers), width, height, duration_seconds and poster_storage_key (videos), consent_checked |
| **post_status** | post_id, user_id (guardian), student_id, seen_at, done_at |

Changing a date on a post updates calendars and reminders, and sends one "date changed" notification.

### Absences
| Table | Key fields |
|---|---|
| **absence_report** | student_id, reported_by_user_id, kind (`full_day`, `late`, `early`, `multi_day`), starts_on, ends_on, time, reason (`illness`, `appointment`, `family`, `other`), note, status (`active`, `cancelled`), seen_by_office_at, seen_by_teacher_at |
| **attendance_entry** | student_id, class_id, date, period (secondary), status (`present`, `absent`, `late`), recorded_by_user_id |
| **absence_followup** | student_id, date, status (`open`, `contacted`, `resolved`), notified_guardians_at, resolved_by_user_id, resolution_note |

Each morning after the cut-off, absent attendance entries with no matching report become **absence follow-ups**. Guardians are notified automatically, and the office sees the open ones on its list.

### Payments
| Table | Key fields |
|---|---|
| **fee_item** | school_year_id, created_by_user_id, title, description, price_cents, price_may_vary, **required** (default true; only optional items can be skipped), due_at, available_from, max_per_student, category (`food`, `trip`, `donation`, `supplies`, `other`), status (`draft`, `open`, `closed`) |
| **fee_option** | fee_item_id, name ("Flavour"), choices (json: `[{"label":"Butter","priceChangeCents":0}]`), required |
| **fee_assignment** | fee_item_id, then **one of:** class_id, grade, whole_school, student_id |
| **fee_skip** | fee_item_id, student_id (unique together), skipped_by_user_id: a guardian chose not to buy an optional item for this child. Deleted on Undo or when paid. |
| **order** | user_id (guardian), status (`cart`, `pending`, `paid`, `failed`, `refunded`), total_cents, receipt_number |
| **order_line** | order_id, fee_item_id, student_id, chosen_options (json), amount_cents |
| **payment** | order_id, processor (`stripe`; `demo` for demo-mode payments, which have no card), processor_reference, amount_cents, status, paid_at, card_brand, card_last4 (never the full card number or address) |

"What does this family owe?" = open fee items assigned to their children, minus order lines already paid, minus optional items skipped.

### Messaging
| Table | Key fields |
|---|---|
| **conversation** | school_id, student_id, post_id (optional), subject, kind (`direct`, `class_broadcast`) |
| **conversation_member** | conversation_id, user_id, last_read_at, muted |
| **message** | conversation_id, sender_user_id, body, sent_at, edited_at |

Admins can view conversations for safety reasons (board policy), and users are told so.

### Notifications and calendar
| Table | Key fields |
|---|---|
| **notification** | user_id, kind (`new_post`, `reminder`, `urgent`, `absence_followup`, `payment_due`, `message`, `digest`), target_type, target_id, channel (`push`, `email`, `sms`), send_at, sent_at, status |
| **notification_setting** | user_id, category, delivery (`instant`, `daily_digest`, `weekly_digest`, `off`; not `off` for actions or urgent), reminder_time (18:00), quiet hours (21:00–07:00) |
| **calendar_feed** | user_id, token (secret, can be reset) |

### History
| Table | Key fields |
|---|---|
| **activity** | at, actor_type (`user`, `system`), actor_user_id, action, target_type, target_id, context (json), details (json) |

## 4. Where the parent home screen comes from

- **Urgent:** `urgent` posts and open **absence follow-ups** for their children.
- **Needs you:** published `action` posts for their children's classes or school, not marked done by this guardian, plus **fee items** assigned to their children, not yet paid and not skipped (one entry per child). Sorted by due date, overdue first.
- **Done / Skipped** (folded, under Needs you): action posts this guardian marked done; optional fee items skipped for their children (`fee_skip`).
- **Coming up:** `event` posts from today to 14 days ahead, counted in the school's time zone.
- **Class feed:** published `info` and `photos` posts for their children's classes or school, newest first. Each item appears in one place only: actions and fees in To do, events in Coming up, urgent items in the banner. **New** posts are those without `post_status.seen_at` for this guardian; opening the feed sets it.

## 5. Walkthrough: Popcorn Fridays

1. **Office staff** creates a **fee item** "Popcorn Fridays 2026/2027", $18.00, with a **fee option** "Flavour: Butter / Cheddar" and a **fee assignment** to the whole school.
2. Each **parent** sees "Popcorn Fridays · $18.00 · due Fri" in **Needs you**, once per child, with **Pay** and (as it's optional) **Skip**, and gets a reminder the evening before.
3. The parent picks "Butter" for one child; the **order line** records student and options.
4. They pay (demo mode today: simulated, processor `demo`; Stripe test mode later). The **payment** succeeds, the order is `paid`, and a receipt is shown and emailed.
5. The item disappears from Needs you; its reminders are cancelled. (Or the parent skips it for that child: a **fee_skip** row, undoable.)
6. The office sees who has paid, who skipped, and who hasn't done either.
7. Every step is one row in **activity**.

## 6. Additions planned (2026-12-08, not yet in the schema)

**Event series** (US-24), e.g. spirit week:
| Table | Key fields |
|---|---|
| **event_series** | school_id, created_by_user_id, title ("Spirit week"), starts_on, ends_on |
| **post** (new field) | series_id (nullable). Each day is an `event` post in the series, with its own title ("Pyjama day") and date. |

Parents see one row per series; the evening heads-up uses the next day's post.

**Per-child actions on a school event** (US-25), e.g. interview day:
| Table | Key fields |
|---|---|
| **post** (new field) | parent_event_post_id (nullable): an `action` post (e.g. "Book your interview by Wed", posted by each teacher to their class) that belongs to a school-wide `event` post. |

For each child, the event shows the status of the linked action from their class: done (✓), open ("book by Wed"), or missing ("details coming from Mme Dubois"). Done status comes from `post_status`.

**Notification preferences** (US-10, US-11): replace per-category delivery with:
| Table | Key fields |
|---|---|
| **notification_setting** | user_id, evening_heads_up (boolean, asked during setup), heads_up_time (default 18:00), weekly_feed_summary (boolean, default off) |

Safety notifications (closures, emergencies, unexplained absences) can't be turned off.

## 7. Left for later

Permission forms with e-signature, refunds, student accounts, report cards, SMS and phone-line absence reporting, importing classes and students from a board's student information system.
