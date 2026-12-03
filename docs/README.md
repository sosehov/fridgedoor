# Design documents

The product and design documents are kept in the project's planning space and summarised here as they settle.

- **Decision (2026-12-03):** build a real, standalone, open-source platform (posts, absences, payments, messaging), launched first as a demo with made-up data, then piloted with a real school.
- **Data model:** see `packages/db/src/schema.ts`. Each table matches the data model document.
- **Actors:** parents, teachers, office staff, school admins, and the system (reminders, follow-ups). Students and board admins later.
- **Home screen order:** Urgent → Action required → Coming up (14 days) → Everything else → Done. See `packages/shared/src/home-feed.ts`.
