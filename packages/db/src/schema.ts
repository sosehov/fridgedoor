/**
 * Database schema. Mirrors the project's data model (docs/data-model.md).
 * Money is stored in cents. Every table has id, created_at and updated_at.
 */
import {
  boolean,
  date,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
  index,
} from 'drizzle-orm/pg-core';

const id = () => uuid('id').primaryKey().defaultRandom();
const timestamps = {
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
};
const ts = (name: string) => timestamp(name, { withTimezone: true });

// ---------- Enums ----------
export const schoolType = pgEnum('school_type', ['elementary', 'secondary']);
export const userStatus = pgEnum('user_status', ['invited', 'active', 'disabled']);
export const staffRole = pgEnum('staff_role', ['teacher', 'office', 'school_admin']);
export const classKind = pgEnum('class_kind', ['homeroom', 'course']);
export const postType = pgEnum('post_type', ['action', 'event', 'info', 'photos']);
export const postState = pgEnum('post_state', ['draft', 'scheduled', 'published', 'archived']);
export const absenceKind = pgEnum('absence_kind', ['full_day', 'late', 'early', 'multi_day']);
export const absenceReason = pgEnum('absence_reason', ['illness', 'appointment', 'family', 'other']);
export const reportStatus = pgEnum('report_status', ['active', 'cancelled']);
export const attendanceStatus = pgEnum('attendance_status', ['present', 'absent', 'late']);
export const followupStatus = pgEnum('followup_status', ['open', 'contacted', 'resolved']);
export const feeCategory = pgEnum('fee_category', ['food', 'trip', 'donation', 'supplies', 'other']);
export const feeStatus = pgEnum('fee_status', ['draft', 'open', 'closed']);
export const orderStatus = pgEnum('order_status', ['cart', 'pending', 'paid', 'failed', 'refunded']);
export const conversationKind = pgEnum('conversation_kind', ['direct', 'class_broadcast']);
export const notificationChannel = pgEnum('notification_channel', ['push', 'email', 'sms']);
export const notificationStatus = pgEnum('notification_status', ['scheduled', 'sent', 'cancelled', 'failed']);
export const actorType = pgEnum('actor_type', ['user', 'system']);

// ---------- School structure ----------
export const boards = pgTable('board', {
  id: id(),
  name: text('name').notNull(),
  shortName: text('short_name'),
  province: text('province').notNull().default('ON'),
  ...timestamps,
});

export const schools = pgTable('school', {
  id: id(),
  boardId: uuid('board_id').notNull().references(() => boards.id),
  name: text('name').notNull(),
  type: schoolType('type').notNull().default('elementary'),
  officePhone: text('office_phone'),
  address: text('address'),
  timezone: text('timezone').notNull().default('America/Toronto'),
  absenceCutoffTime: time('absence_cutoff_time').notNull().default('09:30'),
  languages: text('languages').array().notNull().default(['en', 'fr']),
  ...timestamps,
});

export const schoolYears = pgTable('school_year', {
  id: id(),
  schoolId: uuid('school_id').notNull().references(() => schools.id),
  label: text('label').notNull(),
  startsOn: date('starts_on').notNull(),
  endsOn: date('ends_on').notNull(),
  isCurrent: boolean('is_current').notNull().default(false),
  ...timestamps,
});

export const classes = pgTable('class', {
  id: id(),
  schoolYearId: uuid('school_year_id').notNull().references(() => schoolYears.id),
  name: text('name').notNull(),
  grade: text('grade'),
  kind: classKind('kind').notNull().default('homeroom'),
  room: text('room'),
  ...timestamps,
});

// ---------- People ----------
export const users = pgTable('user', {
  id: id(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  phone: text('phone'),
  language: text('language').notNull().default('en'),
  passwordHash: text('password_hash'),
  status: userStatus('status').notNull().default('active'),
  ...timestamps,
});

export const roles = pgTable(
  'role',
  {
    id: id(),
    userId: uuid('user_id').notNull().references(() => users.id),
    schoolId: uuid('school_id').notNull().references(() => schools.id),
    role: staffRole('role').notNull(),
    officeHours: jsonb('office_hours'),
    autoReply: text('auto_reply'),
    ...timestamps,
  },
  (t) => [uniqueIndex('role_unique').on(t.userId, t.schoolId, t.role)],
);

export const students = pgTable('student', {
  id: id(),
  schoolId: uuid('school_id').notNull().references(() => schools.id),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  preferredName: text('preferred_name'),
  grade: text('grade'),
  photoConsent: boolean('photo_consent').notNull().default(false),
  ...timestamps,
});

export const guardianLinks = pgTable(
  'guardian_link',
  {
    id: id(),
    userId: uuid('user_id').notNull().references(() => users.id),
    studentId: uuid('student_id').notNull().references(() => students.id),
    relationship: text('relationship'),
    canReceiveInfo: boolean('can_receive_info').notNull().default(true),
    canReportAbsence: boolean('can_report_absence').notNull().default(true),
    canPay: boolean('can_pay').notNull().default(true),
    isPrimaryContact: boolean('is_primary_contact').notNull().default(false),
    ...timestamps,
  },
  (t) => [uniqueIndex('guardian_link_unique').on(t.userId, t.studentId)],
);

export const teachingAssignments = pgTable('teaching_assignment', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id),
  classId: uuid('class_id').notNull().references(() => classes.id),
  isLead: boolean('is_lead').notNull().default(true),
  ...timestamps,
});

export const enrollments = pgTable('enrollment', {
  id: id(),
  studentId: uuid('student_id').notNull().references(() => students.id),
  classId: uuid('class_id').notNull().references(() => classes.id),
  startsOn: date('starts_on'),
  endsOn: date('ends_on'),
  ...timestamps,
});

// ---------- Posts ----------
export const posts = pgTable(
  'post',
  {
    id: id(),
    schoolId: uuid('school_id').notNull().references(() => schools.id),
    authorUserId: uuid('author_user_id').notNull().references(() => users.id),
    type: postType('type').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull().default(''),
    dueAt: ts('due_at'),
    startsAt: ts('starts_at'),
    endsAt: ts('ends_at'),
    allDay: boolean('all_day').notNull().default(false),
    pinned: boolean('pinned').notNull().default(false),
    urgent: boolean('urgent').notNull().default(false),
    status: postState('status').notNull().default('draft'),
    publishAt: ts('publish_at'),
    publishedAt: ts('published_at'),
    feeItemId: uuid('fee_item_id'),
    ...timestamps,
  },
  (t) => [index('post_school_status').on(t.schoolId, t.status)],
);

export const postAudiences = pgTable('post_audience', {
  id: id(),
  postId: uuid('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
  classId: uuid('class_id').references(() => classes.id),
  wholeSchool: boolean('whole_school').notNull().default(false),
  ...timestamps,
});

export const attachments = pgTable('attachment', {
  id: id(),
  ownerType: text('owner_type').notNull(),
  ownerId: uuid('owner_id').notNull(),
  filename: text('filename').notNull(),
  contentType: text('content_type').notNull(),
  size: integer('size').notNull(),
  storageKey: text('storage_key').notNull(),
  /** Describes the photo or video for people who can't see it. */
  altText: text('alt_text'),
  /** Size in pixels, so the feed can reserve space before loading. */
  width: integer('width'),
  height: integer('height'),
  /** Videos only: length, and the preview image shown before playing. */
  durationSeconds: integer('duration_seconds'),
  posterStorageKey: text('poster_storage_key'),
  consentChecked: boolean('consent_checked').notNull().default(false),
  ...timestamps,
});

export const postStatuses = pgTable(
  'post_status',
  {
    id: id(),
    postId: uuid('post_id').notNull().references(() => posts.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id),
    studentId: uuid('student_id').references(() => students.id),
    seenAt: ts('seen_at'),
    doneAt: ts('done_at'),
    ...timestamps,
  },
  (t) => [uniqueIndex('post_status_unique').on(t.postId, t.userId)],
);

// ---------- Absences ----------
export const absenceReports = pgTable('absence_report', {
  id: id(),
  studentId: uuid('student_id').notNull().references(() => students.id),
  reportedByUserId: uuid('reported_by_user_id').notNull().references(() => users.id),
  kind: absenceKind('kind').notNull(),
  startsOn: date('starts_on').notNull(),
  endsOn: date('ends_on').notNull(),
  time: time('time'),
  reason: absenceReason('reason').notNull(),
  note: text('note'),
  status: reportStatus('status').notNull().default('active'),
  seenByOfficeAt: ts('seen_by_office_at'),
  seenByTeacherAt: ts('seen_by_teacher_at'),
  ...timestamps,
});

export const attendanceEntries = pgTable('attendance_entry', {
  id: id(),
  studentId: uuid('student_id').notNull().references(() => students.id),
  classId: uuid('class_id').notNull().references(() => classes.id),
  date: date('date').notNull(),
  period: text('period'),
  status: attendanceStatus('status').notNull(),
  recordedByUserId: uuid('recorded_by_user_id').notNull().references(() => users.id),
  ...timestamps,
});

export const absenceFollowups = pgTable('absence_followup', {
  id: id(),
  studentId: uuid('student_id').notNull().references(() => students.id),
  date: date('date').notNull(),
  status: followupStatus('status').notNull().default('open'),
  notifiedGuardiansAt: ts('notified_guardians_at'),
  resolvedByUserId: uuid('resolved_by_user_id').references(() => users.id),
  resolutionNote: text('resolution_note'),
  ...timestamps,
});

// ---------- Payments ----------
export const feeItems = pgTable('fee_item', {
  id: id(),
  schoolYearId: uuid('school_year_id').notNull().references(() => schoolYears.id),
  createdByUserId: uuid('created_by_user_id').notNull().references(() => users.id),
  title: text('title').notNull(),
  description: text('description'),
  priceCents: integer('price_cents').notNull(),
  priceMayVary: boolean('price_may_vary').notNull().default(false),
  /** Optional fees (e.g. popcorn, donations) can be skipped by parents; required ones (e.g. a class trip) can't. */
  required: boolean('required').notNull().default(true),
  dueAt: ts('due_at'),
  availableFrom: ts('available_from'),
  maxPerStudent: integer('max_per_student').notNull().default(1),
  category: feeCategory('category').notNull().default('other'),
  status: feeStatus('status').notNull().default('draft'),
  ...timestamps,
});

export const feeOptions = pgTable('fee_option', {
  id: id(),
  feeItemId: uuid('fee_item_id').notNull().references(() => feeItems.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  /** e.g. [{"label":"Butter","priceChangeCents":0}] */
  choices: jsonb('choices').notNull(),
  required: boolean('required').notNull().default(true),
  ...timestamps,
});

/** Exactly one of classId, grade, wholeSchool or studentId is set. */
export const feeAssignments = pgTable('fee_assignment', {
  id: id(),
  feeItemId: uuid('fee_item_id').notNull().references(() => feeItems.id, { onDelete: 'cascade' }),
  classId: uuid('class_id').references(() => classes.id),
  grade: text('grade'),
  wholeSchool: boolean('whole_school').notNull().default(false),
  studentId: uuid('student_id').references(() => students.id),
  ...timestamps,
});

/** A parent chose not to buy an optional fee item for one child. Shared by the child's guardians, like a payment. */
export const feeSkips = pgTable(
  'fee_skip',
  {
    id: id(),
    feeItemId: uuid('fee_item_id').notNull().references(() => feeItems.id, { onDelete: 'cascade' }),
    studentId: uuid('student_id').notNull().references(() => students.id),
    skippedByUserId: uuid('skipped_by_user_id').notNull().references(() => users.id),
    ...timestamps,
  },
  (t) => [uniqueIndex('fee_skip_unique').on(t.feeItemId, t.studentId)],
);

export const orders = pgTable('order', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id),
  status: orderStatus('status').notNull().default('cart'),
  totalCents: integer('total_cents').notNull().default(0),
  receiptNumber: text('receipt_number').unique(),
  ...timestamps,
});

export const orderLines = pgTable('order_line', {
  id: id(),
  orderId: uuid('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  feeItemId: uuid('fee_item_id').notNull().references(() => feeItems.id),
  studentId: uuid('student_id').notNull().references(() => students.id),
  chosenOptions: jsonb('chosen_options'),
  amountCents: integer('amount_cents').notNull(),
  ...timestamps,
});

/** Only the card brand and last 4 digits are ever stored. */
export const payments = pgTable('payment', {
  id: id(),
  orderId: uuid('order_id').notNull().unique().references(() => orders.id),
  processor: text('processor').notNull().default('stripe'),
  processorReference: text('processor_reference'),
  amountCents: integer('amount_cents').notNull(),
  status: text('status').notNull(),
  paidAt: ts('paid_at'),
  cardBrand: text('card_brand'),
  cardLast4: text('card_last4'),
  ...timestamps,
});

// ---------- Messaging ----------
export const conversations = pgTable('conversation', {
  id: id(),
  schoolId: uuid('school_id').notNull().references(() => schools.id),
  studentId: uuid('student_id').references(() => students.id),
  postId: uuid('post_id').references(() => posts.id),
  subject: text('subject'),
  kind: conversationKind('kind').notNull().default('direct'),
  ...timestamps,
});

export const conversationMembers = pgTable('conversation_member', {
  id: id(),
  conversationId: uuid('conversation_id')
    .notNull()
    .references(() => conversations.id, { onDelete: 'cascade' }),
  userId: uuid('user_id').notNull().references(() => users.id),
  lastReadAt: ts('last_read_at'),
  muted: boolean('muted').notNull().default(false),
  ...timestamps,
});

export const messages = pgTable('message', {
  id: id(),
  conversationId: uuid('conversation_id')
    .notNull()
    .references(() => conversations.id, { onDelete: 'cascade' }),
  senderUserId: uuid('sender_user_id').notNull().references(() => users.id),
  body: text('body').notNull(),
  sentAt: ts('sent_at').notNull().defaultNow(),
  editedAt: ts('edited_at'),
  ...timestamps,
});

// ---------- Notifications and calendar ----------
export const notifications = pgTable('notification', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id),
  kind: text('kind').notNull(),
  targetType: text('target_type'),
  targetId: uuid('target_id'),
  channel: notificationChannel('channel').notNull(),
  sendAt: ts('send_at').notNull(),
  sentAt: ts('sent_at'),
  status: notificationStatus('status').notNull().default('scheduled'),
  ...timestamps,
});

export const notificationSettings = pgTable('notification_setting', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => users.id),
  category: text('category').notNull(),
  delivery: text('delivery').notNull().default('instant'),
  reminderTime: time('reminder_time').notNull().default('18:00'),
  quietStart: time('quiet_start').notNull().default('21:00'),
  quietEnd: time('quiet_end').notNull().default('07:00'),
  ...timestamps,
});

export const calendarFeeds = pgTable('calendar_feed', {
  id: id(),
  userId: uuid('user_id').notNull().unique().references(() => users.id),
  token: text('token').notNull().unique(),
  ...timestamps,
});

// ---------- History ----------
/** One row per action: actor → action → target. */
export const activities = pgTable(
  'activity',
  {
    id: id(),
    at: ts('at').notNull().defaultNow(),
    actorType: actorType('actor_type').notNull(),
    actorUserId: uuid('actor_user_id').references(() => users.id),
    action: text('action').notNull(),
    targetType: text('target_type').notNull(),
    targetId: uuid('target_id'),
    context: jsonb('context'),
    details: jsonb('details'),
    ...timestamps,
  },
  (t) => [index('activity_target').on(t.targetType, t.targetId)],
);
