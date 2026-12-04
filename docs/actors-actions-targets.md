# Actors, Actions and Targets

_"Who does what to which thing." The things themselves are in `data-model.md`. Every action is saved as one row in the `activity` table._

> **Actor** + **Action** + **Target** (+ optional context)
>
> e.g. *Teacher* **published** *Post "Field trip form due Friday"* **to** *Class Grade 3*
> e.g. *Parent* **paid** *Fee item "Popcorn Fridays"* **for** *Student Ava*

## 1. Actors

| Actor | Who it is | First version? |
|---|---|---|
| **Parent / guardian** | Sees what matters, reports absences, pays, messages teachers | Yes |
| **Teacher** | Posts updates, events and photos; takes attendance; replies to parents | Yes |
| **Office staff** | Creates fee items, handles absences and follow-ups, sends school-wide and urgent messages | Yes |
| **School admin** | Sets up classes, staff, students, guardian links, settings | Yes (can be the office in the demo) |
| **System** | Sends reminders and digests, creates absence follow-ups each morning, sends receipts | Yes |
| **Student** | Sees class posts and due dates | Later (read-only) |
| **Board admin** | Manages several schools | Later |

## 2. Targets

| Group | Targets |
|---|---|
| School structure | Board, School, School year, Class |
| People | User, Role, Student, Guardian link, Teaching assignment, Enrollment |
| Posts | Post, Post audience, Attachment, Post status |
| Absences | Absence report, Attendance entry, Absence follow-up |
| Payments | Fee item, Fee option, Fee assignment, Order, Order line, Payment |
| Messaging | Conversation, Message |
| Notifications | Notification, Notification setting, Calendar feed |
| History | Activity |

## 3. Actions

### Parent / guardian
| Action | Target |
|---|---|
| accepts invitation, signs in | User |
| views | Home screen, Calendar |
| marks done / undoes | Post (action) → Post status |
| reports, cancels | Absence report |
| explains | Absence follow-up |
| chooses options, adds to cart, pays | Fee item → Order, Order line, Payment |
| views, downloads | Receipt |
| starts, sends, reads | Conversation, Message |
| searches | Posts, Messages |
| changes | Notification setting, Calendar feed, language |

### Teacher
| Action | Target |
|---|---|
| drafts, publishes, schedules, edits, archives | Post (to their classes) |
| changes the date of | Post → notifies guardians, updates reminders |
| pins / unpins | Post |
| attaches | Attachment (photo-consent check) |
| sees who has seen or done | Post status |
| records | Attendance entry |
| sees | Absence reports for their classes |
| replies, messages all parents of a class | Conversation, Message |
| sets | Office hours, auto-reply |

### Office staff
| Action | Target |
|---|---|
| creates, opens, closes | Fee item, Fee option |
| assigns | Fee assignment (class, grade, whole school, student) |
| views paid / unpaid report | Order, Payment |
| views today's list | Absence report, Absence follow-up |
| contacts, resolves | Absence follow-up |
| publishes | Post (school-wide), urgent Post |
| messages | Conversation |

### School admin
| Action | Target |
|---|---|
| sets up | School, School year, Class |
| invites, disables | User |
| gives, removes | Role |
| adds, edits | Student, Enrollment, Teaching assignment |
| links, restricts | Guardian link (incl. custody restrictions) |
| views (for safety) | Conversation |

### System
| Action | Target |
|---|---|
| sends | Notification (new post, reminder, digest, urgent, receipt) |
| schedules, cancels | Notification (e.g. cancelled when a post is done or a fee paid) |
| creates (each morning after the cut-off) | Absence follow-up |
| notifies guardians about | Absence follow-up |
| confirms | Payment |
| issues | Receipt number |

## 4. Three main stories

**A. A teacher posts a deadline**
1. *Teacher* **published** *Post "Field trip form"* (action, due Fri) to *Grade 3*
2. *System* **sent** a new-post notification to each Grade 3 guardian
3. *System* **sent** a reminder Thursday 6 p.m. to guardians who hadn't marked it done
4. *Parent* **marked done** the post
5. *Teacher* **saw** that 22 of 24 families are done

**B. A parent reports an absence**
1. *Parent* **reported** an absence (Ava, full day, illness); office and teacher see it
2. *Teacher* **recorded** attendance: Ava absent (matches the report); Leo absent (no report)
3. *System* **created** a follow-up for Leo and **notified** his guardians
4. *Parent* **explained** ("dentist"); *Office* **resolved** it

**C. Popcorn day**
1. *Office* **created** fee item "Popcorn Fridays" ($18.00, flavour option) for the whole school
2. *System* **sent** a payment-due notification
3. *Parent* **chose** "Butter", **paid**; *System* **confirmed** and **issued** a receipt
4. *Office* **viewed** the paid / unpaid report
