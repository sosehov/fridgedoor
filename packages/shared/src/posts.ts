import type { PostType } from './types';

export const POST_TYPES: PostType[] = ['action', 'event', 'info', 'photos'];
export const TITLE_MAX = 200;
export const BODY_MAX = 10_000;

/** What a teacher fills in. Dates are on the school's clock. */
export interface PostInput {
  type: PostType | null;
  title: string;
  body: string;
  classIds: string[];
  /** "2026-12-10". Actions: the due date. Events: the day. Ignored for Info and Photos. */
  date: string | null;
  /** Events only: "18:30", or null for all day. */
  time: string | null;
}

export type PostProblem = 'type' | 'title' | 'titleTooLong' | 'bodyTooLong' | 'classes' | 'date' | 'time';

/** Whether this type needs a date before it can be published. */
export const needsDate = (type: PostType | null) => type === 'action' || type === 'event';

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const realDate = (d: string) => DATE.test(d) && new Date(`${d}T00:00:00Z`).toISOString().startsWith(d);

/**
 * What's missing or wrong. A draft can be unfinished (no classes, no date
 * yet), but always has a type and a title. Publishing needs a class, and a
 * date for Action required and Event (US-04).
 */
export function postProblems(input: PostInput, publish: boolean): PostProblem[] {
  const problems: PostProblem[] = [];
  if (!input.type || !POST_TYPES.includes(input.type)) problems.push('type');
  if (!input.title.trim()) problems.push('title');
  if (input.title.length > TITLE_MAX) problems.push('titleTooLong');
  if (input.body.length > BODY_MAX) problems.push('bodyTooLong');
  if (publish && input.classIds.length === 0) problems.push('classes');
  if (needsDate(input.type)) {
    if (input.date ? !realDate(input.date) : publish) problems.push('date');
    if (input.type === 'event' && input.time !== null && !TIME.test(input.time)) problems.push('time');
  }
  return problems;
}

/** One of the teacher's classes. */
export interface TeacherClass {
  id: string;
  name: string;
}

/** A post on the teacher's "My posts" list. */
export interface TeacherPost extends PostInput {
  id: string;
  type: PostType;
  status: 'draft' | 'published';
  classNames: string[];
  publishedAt: string | null;
  updatedAt: string;
}
