/**
 * Demo data: a made-up school, families, teachers and posts.
 * No real people. Dates are relative to "now" so the demo always looks current.
 */
import type { Db } from './client';
import * as s from './schema';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export interface DemoIds {
  parentId: string;
  parentEmail: string;
  otherParentId: string;
  teacherChenId: string;
  teacherPatelId: string;
  officeId: string;
  avaId: string;
  leoId: string;
  grade3Id: string;
  grade6Id: string;
  grade1Id: string;
}

/** Sets a time of day on a date offset by `days` from `now`. */
function at(now: Date, days: number, hour: number, minute = 0): Date {
  const d = new Date(now.getTime() + days * DAY);
  d.setHours(hour, minute, 0, 0);
  return d;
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

  const [grade1, grade3, grade6] = await db
    .insert(s.classes)
    .values([
      { schoolYearId: year!.id, name: 'Grade 1 · Room 4', grade: '1', room: '4' },
      { schoolYearId: year!.id, name: 'Grade 3 · Room 12', grade: '3', room: '12' },
      { schoolYearId: year!.id, name: 'Grade 6 · Room 21', grade: '6', room: '21' },
    ])
    .returning();

  const [parent, otherParent, chen, patel, office] = await db
    .insert(s.users)
    .values([
      { email: 'maria.lopez@example.com', name: 'Maria Lopez' },
      { email: 'sam.nguyen@example.com', name: 'Sam Nguyen' },
      { email: 'l.chen@example.com', name: 'Ms. Chen' },
      { email: 'r.patel@example.com', name: 'Mr. Patel' },
      { email: 'office@example.com', name: 'Mme Roy (Office)' },
    ])
    .returning();

  await db.insert(s.roles).values([
    { userId: chen!.id, schoolId, role: 'teacher' },
    { userId: patel!.id, schoolId, role: 'teacher' },
    { userId: office!.id, schoolId, role: 'office' },
    { userId: office!.id, schoolId, role: 'school_admin' },
  ]);

  const [ava, leo, noah, mia] = await db
    .insert(s.students)
    .values([
      { schoolId, firstName: 'Ava', lastName: 'Lopez', grade: '3', photoConsent: true },
      { schoolId, firstName: 'Leo', lastName: 'Lopez', grade: '6', photoConsent: true },
      { schoolId, firstName: 'Noah', lastName: 'Nguyen', grade: '3', photoConsent: false },
      { schoolId, firstName: 'Mia', lastName: 'Nguyen', grade: '1', photoConsent: true },
    ])
    .returning();

  await db.insert(s.guardianLinks).values([
    { userId: parent!.id, studentId: ava!.id, relationship: 'mother', isPrimaryContact: true },
    { userId: parent!.id, studentId: leo!.id, relationship: 'mother', isPrimaryContact: true },
    { userId: otherParent!.id, studentId: noah!.id, relationship: 'father', isPrimaryContact: true },
    { userId: otherParent!.id, studentId: mia!.id, relationship: 'father', isPrimaryContact: true },
  ]);

  await db.insert(s.teachingAssignments).values([
    { userId: chen!.id, classId: grade3!.id },
    { userId: patel!.id, classId: grade6!.id },
    { userId: chen!.id, classId: grade1!.id },
  ]);

  await db.insert(s.enrollments).values([
    { studentId: ava!.id, classId: grade3!.id },
    { studentId: noah!.id, classId: grade3!.id },
    { studentId: leo!.id, classId: grade6!.id },
    { studentId: mia!.id, classId: grade1!.id },
  ]);

  // ---- Posts ----
  type NewPost = typeof s.posts.$inferInsert;
  const published = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * HOUR);
  const postDefs: { post: NewPost; classIds?: string[]; wholeSchool?: boolean }[] = [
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
        title: 'Math unit test', body: 'Fractions and decimals. Review sheet is attached.',
        startsAt: at(now, 11, 9, 0), publishedAt: published(48),
      },
      classIds: [grade6!.id],
    },
    {
      post: {
        schoolId, authorUserId: chen!.id, type: 'photos', status: 'published',
        title: 'Science fair: 24 new photos', publishedAt: published(2),
      },
      classIds: [grade3!.id],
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
  }

  // ---- Fees (inspired by real SchoolCash items) ----
  const [popcorn, giving, trip] = await db
    .insert(s.feeItems)
    .values([
      {
        schoolYearId: year!.id, createdByUserId: office!.id, title: 'Popcorn Fridays 2026/2027',
        description: 'A bag of popcorn every Friday until June.', priceCents: 1800,
        dueAt: at(now, 2, 23, 59), category: 'food', status: 'open',
      },
      {
        schoolYearId: year!.id, createdByUserId: office!.id, title: 'Gift of Giving 2026/2027',
        priceCents: 200, priceMayVary: true, dueAt: at(now, 1, 23, 59),
        category: 'donation', status: 'open',
      },
      {
        schoolYearId: year!.id, createdByUserId: office!.id, title: 'Grade 6 trip: Museum of Nature',
        priceCents: 2500, dueAt: at(now, 10, 23, 59), category: 'trip', status: 'open',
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

  // Leo's Gift of Giving is already paid, so it should not show as "to pay".
  const [order] = await db
    .insert(s.orders)
    .values({ userId: parent!.id, status: 'paid', totalCents: 200, receiptNumber: 'FD-2026-000001' })
    .returning();
  await db.insert(s.orderLines).values({
    orderId: order!.id, feeItemId: giving!.id, studentId: leo!.id, amountCents: 200,
  });
  await db.insert(s.payments).values({
    orderId: order!.id, processor: 'stripe', amountCents: 200, status: 'succeeded',
    paidAt: published(24), cardBrand: 'visa', cardLast4: '4242',
  });

  return {
    parentId: parent!.id,
    parentEmail: parent!.email,
    otherParentId: otherParent!.id,
    teacherChenId: chen!.id,
    teacherPatelId: patel!.id,
    officeId: office!.id,
    avaId: ava!.id,
    leoId: leo!.id,
    grade3Id: grade3!.id,
    grade6Id: grade6!.id,
    grade1Id: grade1!.id,
  };
}
