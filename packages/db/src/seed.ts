/**
 * Demo data: a made-up school, families, teachers and posts.
 * No real people. Dates are relative to "now" so the demo always looks current.
 */
import type { Db } from './client';
import * as s from './schema';

const HOUR = 60 * 60 * 1000;
const TIME_ZONE = 'America/Toronto';

export interface DemoIds {
  parentId: string;
  parentEmail: string;
  otherParentId: string;
  teacherChenId: string;
  teacherPatelId: string;
  teacherDuboisId: string;
  officeId: string;
  avaId: string;
  leoId: string;
  milaId: string;
  grade3Id: string;
  grade6Id: string;
  grade1Id: string;
  kindergartenId: string;
}

/** The wall-clock time in Toronto at an instant, written as if it were UTC. */
function torontoWallClock(instant: Date): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, hourCycle: 'h23',
    year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return new Date(Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')));
}

/** A time of day in Toronto, `days` after today there, whatever the server's time zone. */
function at(now: Date, days: number, hour: number, minute = 0): Date {
  const today = torontoWallClock(now);
  const wanted = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + days, hour, minute);
  const offset = torontoWallClock(new Date(wanted)).getTime() - wanted;
  return new Date(wanted - offset);
}

export async function seedDemo(db: Db, now: Date = new Date()): Promise<DemoIds> {
  const [board] = await db
    .insert(s.boards)
    .values({ name: 'Demo District School Board', shortName: 'DDSB' })
    .returning();
  const [school] = await db
    .insert(s.schools)
    .values({
      boardId: board!.id,
      name: 'Maple Grove Public School',
      officePhone: '613-555-0100',
      absenceCutoffTime: '09:30',
    })
    .returning();
  const schoolId = school!.id;

  const [year] = await db
    .insert(s.schoolYears)
    .values({
      schoolId,
      label: '2026/2027',
      startsOn: '2026-09-02',
      endsOn: '2027-06-25',
      isCurrent: true,
    })
    .returning();

  const [grade1, grade3, grade6, kindergarten] = await db
    .insert(s.classes)
    .values([
      { schoolYearId: year!.id, name: 'Grade 1 · Room 4', grade: '1', room: '4' },
      { schoolYearId: year!.id, name: 'Grade 3 · Room 12', grade: '3', room: '12' },
      { schoolYearId: year!.id, name: 'Grade 6 · Room 21', grade: '6', room: '21' },
      { schoolYearId: year!.id, name: 'JK · Room 2', grade: 'JK', room: '2' },
    ])
    .returning();

  const [parent, otherParent, chen, patel, office, dubois] = await db
    .insert(s.users)
    .values([
      { email: 'maria.lopez@example.com', name: 'Maria Lopez' },
      { email: 'sam.nguyen@example.com', name: 'Sam Nguyen' },
      { email: 'l.chen@example.com', name: 'Ms. Chen' },
      { email: 'r.patel@example.com', name: 'Mr. Patel' },
      { email: 'office@example.com', name: 'Mme Roy (Office)' },
      { email: 'c.dubois@example.com', name: 'Mme Dubois' },
    ])
    .returning();

  await db.insert(s.roles).values([
    { userId: chen!.id, schoolId, role: 'teacher' },
    { userId: patel!.id, schoolId, role: 'teacher' },
    { userId: dubois!.id, schoolId, role: 'teacher' },
    { userId: office!.id, schoolId, role: 'office' },
    { userId: office!.id, schoolId, role: 'school_admin' },
  ]);

  const [ava, leo, noah, mia, mila] = await db
    .insert(s.students)
    .values([
      { schoolId, firstName: 'Ava', lastName: 'Lopez', grade: '3', photoConsent: true },
      { schoolId, firstName: 'Leo', lastName: 'Lopez', grade: '6', photoConsent: true },
      { schoolId, firstName: 'Noah', lastName: 'Nguyen', grade: '3', photoConsent: false },
      { schoolId, firstName: 'Mia', lastName: 'Nguyen', grade: '1', photoConsent: true },
      { schoolId, firstName: 'Mila', lastName: 'Lopez', grade: 'JK', photoConsent: true },
    ])
    .returning();

  await db.insert(s.guardianLinks).values([
    { userId: parent!.id, studentId: ava!.id, relationship: 'mother', isPrimaryContact: true },
    { userId: parent!.id, studentId: leo!.id, relationship: 'mother', isPrimaryContact: true },
    { userId: parent!.id, studentId: mila!.id, relationship: 'mother', isPrimaryContact: true },
    { userId: otherParent!.id, studentId: noah!.id, relationship: 'father', isPrimaryContact: true },
    { userId: otherParent!.id, studentId: mia!.id, relationship: 'father', isPrimaryContact: true },
  ]);

  await db.insert(s.teachingAssignments).values([
    { userId: chen!.id, classId: grade3!.id },
    { userId: patel!.id, classId: grade6!.id },
    { userId: chen!.id, classId: grade1!.id },
    { userId: dubois!.id, classId: kindergarten!.id },
  ]);

  await db.insert(s.enrollments).values([
    { studentId: ava!.id, classId: grade3!.id },
    { studentId: noah!.id, classId: grade3!.id },
    { studentId: leo!.id, classId: grade6!.id },
    { studentId: mia!.id, classId: grade1!.id },
    { studentId: mila!.id, classId: kindergarten!.id },
  ]);

  // ---- Posts ----
  type NewPost = typeof s.posts.$inferInsert;
  const published = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * HOUR);
  type NewMedia = Omit<typeof s.attachments.$inferInsert, 'ownerType' | 'ownerId' | 'size'>;
  // Drawings from apps/web/public/demo, never photos of real children.
  const placeholder = (name: string, altText: string): NewMedia => ({
    filename: `${name}.svg`, contentType: 'image/svg+xml', storageKey: `demo/${name}.svg`,
    altText, width: 800, height: 600, consentChecked: true,
  });
  const postDefs: { post: NewPost; classIds?: string[]; wholeSchool?: boolean; media?: NewMedia[] }[] = [
    {
      post: {
        schoolId, authorUserId: chen!.id, type: 'action', status: 'published',
        title: 'Field trip permission form',
        body: 'Please sign and return the permission form for our trip to the Science Centre.',
        dueAt: at(now, 1, 23, 59), publishedAt: published(30),
      },
      classIds: [grade3!.id],
    },
    {
      post: {
        schoolId, authorUserId: office!.id, type: 'action', status: 'published',
        title: 'Update your emergency contacts',
        body: 'Please confirm your emergency contacts for the new school year.',
        dueAt: at(now, -3, 23, 59), publishedAt: published(24 * 10),
      },
      wholeSchool: true,
    },
    {
      post: {
        schoolId, authorUserId: office!.id, type: 'event', status: 'published',
        title: 'Winter concert', body: 'Join us in the gym. Doors open at 6 p.m.',
        startsAt: at(now, 7, 18, 30), publishedAt: published(24 * 5),
      },
      wholeSchool: true,
    },
    {
      post: {
        schoolId, authorUserId: office!.id, type: 'event', status: 'published',
        title: 'PA day: no school', allDay: true,
        startsAt: at(now, 8, 0, 0), publishedAt: published(24 * 20),
      },
      wholeSchool: true,
    },
    {
      post: {
        schoolId, authorUserId: patel!.id, type: 'event', status: 'published',
        title: 'Math unit test', body: 'Fractions and decimals. The review sheet went home today.',
        startsAt: at(now, 11, 9, 0), publishedAt: published(48),
      },
      classIds: [grade6!.id],
    },
    {
      post: {
        schoolId, authorUserId: chen!.id, type: 'photos', status: 'published',
        title: 'Science fair photos', body: 'So many great questions today!', publishedAt: published(2),
      },
      classIds: [grade3!.id],
      media: [
        placeholder('volcano', 'A model volcano erupting on a table'),
        placeholder('magnets', 'A horseshoe magnet picking up paper clips'),
      ],
    },
    // Kindergarten: the booking link sits between photos and a video, as in the
    // story this project started from (docs/user-stories.md).
    {
      post: {
        schoolId, authorUserId: dubois!.id, type: 'photos', status: 'published',
        title: 'Painting morning', body: 'We mixed our own colours today. Ask about the purple!',
        publishedAt: published(3),
      },
      classIds: [kindergarten!.id],
      media: [
        placeholder('painting', 'A painting of a house under a yellow sun'),
        placeholder('handprints', 'Colourful handprints on paper'),
        placeholder('leaves', 'A collage of autumn leaves'),
      ],
    },
    {
      post: {
        schoolId, authorUserId: dubois!.id, type: 'action', status: 'published',
        title: 'Book your interview',
        body: 'Choose a time for our parent–teacher interview: https://example.com/interviews/jk-room-2. Booking closes soon.',
        dueAt: at(now, 3, 23, 59), publishedAt: published(4),
      },
      classIds: [kindergarten!.id],
    },
    {
      post: {
        schoolId, authorUserId: dubois!.id, type: 'photos', status: 'published',
        title: 'Our tallest block tower yet', body: 'Count the blocks with us.', publishedAt: published(6),
      },
      classIds: [kindergarten!.id],
      media: [
        {
          // No real video exists: only the preview image can be shown.
          filename: 'block-tower.mp4', contentType: 'video/mp4', storageKey: 'unavailable/block-tower.mp4',
          posterStorageKey: 'demo/block-tower.svg', altText: 'A tall tower of coloured blocks',
          width: 800, height: 600, durationSeconds: 42, consentChecked: true,
        },
      ],
    },
    {
      post: {
        schoolId, authorUserId: dubois!.id, type: 'info', status: 'published',
        title: 'This week in JK',
        body: 'We are learning about patterns, and practising zipping our own coats.',
        publishedAt: published(28),
      },
      classIds: [kindergarten!.id],
    },
    {
      post: {
        schoolId, authorUserId: dubois!.id, type: 'event', status: 'published',
        title: 'Crazy hair day', body: 'The sillier the better.', allDay: true,
        startsAt: at(now, 1, 0, 0), publishedAt: published(50),
      },
      classIds: [kindergarten!.id],
    },
    {
      post: {
        schoolId, authorUserId: office!.id, type: 'event', status: 'published',
        title: 'Parent–teacher interviews', body: 'Each teacher will post how to book a time.', allDay: true,
        startsAt: at(now, 5, 0, 0), publishedAt: published(24 * 6),
      },
      wholeSchool: true,
    },
    {
      post: {
        schoolId, authorUserId: patel!.id, type: 'info', status: 'published',
        title: 'Next week we start our poetry unit', publishedAt: published(26),
      },
      classIds: [grade6!.id],
    },
    {
      post: {
        schoolId, authorUserId: chen!.id, type: 'info', status: 'published',
        title: 'Grade 1 reading buddies start Monday', publishedAt: published(5),
      },
      classIds: [grade1!.id],
    },
    {
      post: {
        schoolId, authorUserId: chen!.id, type: 'action', status: 'draft',
        title: 'Draft: pizza lunch volunteers', dueAt: at(now, 6, 23, 59),
      },
      classIds: [grade3!.id],
    },
  ];

  for (const def of postDefs) {
    const [post] = await db.insert(s.posts).values(def.post).returning();
    if (def.wholeSchool) {
      await db.insert(s.postAudiences).values({ postId: post!.id, wholeSchool: true });
    }
    for (const classId of def.classIds ?? []) {
      await db.insert(s.postAudiences).values({ postId: post!.id, classId });
    }
    // Each family has already seen the posts from more than a day ago, so only
    // the recent ones count as new in the class feed.
    const old = def.post.publishedAt && def.post.publishedAt < published(24);
    const families = [
      { userId: parent!.id, classIds: [grade3!.id, grade6!.id, kindergarten!.id] },
      { userId: otherParent!.id, classIds: [grade3!.id, grade1!.id] },
    ];
    for (const family of families) {
      const reaches = def.wholeSchool || def.classIds?.some((id) => family.classIds.includes(id));
      if (old && reaches) {
        await db.insert(s.postStatuses).values({ postId: post!.id, userId: family.userId, seenAt: def.post.publishedAt });
      }
    }
    for (const [i, media] of (def.media ?? []).entries()) {
      await db.insert(s.attachments).values({
        ...media, ownerType: 'post', ownerId: post!.id, size: 1000,
        createdAt: new Date(now.getTime() + i), // keeps the order they were added in
      });
    }
  }

  // ---- Fees (inspired by real SchoolCash items) ----
  const [popcorn, giving, trip] = await db
    .insert(s.feeItems)
    .values([
      {
        schoolYearId: year!.id, createdByUserId: office!.id, title: 'Popcorn Fridays 2026/2027',
        description: 'A bag of popcorn every Friday until June.', priceCents: 1800,
        dueAt: at(now, 2, 23, 59), category: 'food', status: 'open', required: false,
      },
      {
        schoolYearId: year!.id, createdByUserId: office!.id, title: 'Gift of Giving 2026/2027',
        priceCents: 200, priceMayVary: true, dueAt: at(now, 1, 23, 59),
        category: 'donation', status: 'open', required: false,
      },
      {
        schoolYearId: year!.id, createdByUserId: office!.id, title: 'Grade 6 trip: Museum of Nature',
        priceCents: 2500, dueAt: at(now, 10, 23, 59), category: 'trip', status: 'open', required: true,
      },
    ])
    .returning();

  await db.insert(s.feeOptions).values({
    feeItemId: popcorn!.id,
    name: 'Flavour',
    choices: [
      { label: 'Butter', priceChangeCents: 0 },
      { label: 'Cheddar', priceChangeCents: 0 },
    ],
  });

  await db.insert(s.feeAssignments).values([
    { feeItemId: popcorn!.id, wholeSchool: true },
    { feeItemId: giving!.id, wholeSchool: true },
    { feeItemId: trip!.id, grade: '6' },
  ]);

  // Already paid, so these should not show as "to pay": Leo's Gift of Giving, and
  // Mila's Gift of Giving and popcorn.
  const [order] = await db
    .insert(s.orders)
    .values({ userId: parent!.id, status: 'paid', totalCents: 2200, receiptNumber: 'FD-2026-000001' })
    .returning();
  await db.insert(s.orderLines).values([
    { orderId: order!.id, feeItemId: giving!.id, studentId: leo!.id, amountCents: 200 },
    { orderId: order!.id, feeItemId: giving!.id, studentId: mila!.id, amountCents: 200 },
    {
      orderId: order!.id, feeItemId: popcorn!.id, studentId: mila!.id, amountCents: 1800,
      chosenOptions: { Flavour: 'Butter' },
    },
  ]);
  await db.insert(s.payments).values({
    orderId: order!.id, processor: 'stripe', amountCents: 2200, status: 'succeeded',
    paidAt: published(24), cardBrand: 'visa', cardLast4: '4242',
  });

  // ---- Absences ----
  // Noah was marked absent today with no report, so Sam sees the Urgent banner.
  await db.insert(s.absenceFollowups).values({
    studentId: noah!.id, date: torontoWallClock(now).toISOString().slice(0, 10), status: 'open',
  });

  return {
    parentId: parent!.id,
    parentEmail: parent!.email,
    otherParentId: otherParent!.id,
    teacherChenId: chen!.id,
    teacherPatelId: patel!.id,
    teacherDuboisId: dubois!.id,
    officeId: office!.id,
    avaId: ava!.id,
    leoId: leo!.id,
    milaId: mila!.id,
    grade3Id: grade3!.id,
    grade6Id: grade6!.id,
    grade1Id: grade1!.id,
    kindergartenId: kindergarten!.id,
  };
}
