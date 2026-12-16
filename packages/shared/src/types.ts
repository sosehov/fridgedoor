/** Types shared by the API and the web app. */

export type PostType = 'action' | 'event' | 'info' | 'photos';

export interface ChildRef {
  id: string;
  name: string;
}

/** A photo, video or file on a post. */
export interface MediaItem {
  id: string;
  kind: 'image' | 'video' | 'file';
  filename: string;
  /** Null when the file can't be served yet (there is no file storage so far). */
  url: string | null;
  /** Videos: the preview image. */
  posterUrl: string | null;
  alt: string | null;
  width: number | null;
  height: number | null;
  durationSeconds: number | null;
}

/** A choice parents make when paying, e.g. "Flavour: Butter / Cheddar". */
export interface FeeOption {
  name: string;
  required: boolean;
  choices: { label: string; priceChangeCents: number }[];
}

/** Fee details on a home screen entry: one entry per fee per child. */
export interface FeeInfo {
  feeId: string;
  studentId: string;
  /** Required fees can't be skipped. */
  required: boolean;
  options: FeeOption[];
}

/** Shown after paying. */
export interface Receipt {
  receiptNumber: string;
  paidAt: string;
  totalCents: number;
  lines: { title: string; childName: string; options: Record<string, string>; amountCents: number }[];
}

/** One entry on the parent's home screen. */
export interface FeedItem {
  id: string;
  /** Where the entry comes from. */
  kind: 'post' | 'fee' | 'followup';
  /** For posts: the post type. Fees count as actions; follow-ups as urgent. */
  type: PostType;
  /** Empty for follow-ups: the app writes that message in the parent's language. */
  title: string;
  body: string;
  /** Who posted it. Null for fees and follow-ups, which come from the office. */
  author: string | null;
  /** The classes it was posted to, limited to the parent's own children's classes. */
  classNames: string[];
  wholeSchool: boolean;
  children: ChildRef[];
  /** ISO date-time. Due date for actions and fees, start for events. */
  date: string | null;
  urgent: boolean;
  done: boolean;
  /** Fees only: a guardian chose not to buy this one for this child. */
  skipped?: boolean;
  fee?: FeeInfo;
  /** Posts only: the parent has had the class feed open since it was posted. */
  seen?: boolean;
  /** Events that last the whole day show no time. */
  allDay?: boolean;
  /** Amount in cents, for fees. */
  amountCents?: number;
  amountMayVary?: boolean;
  media: MediaItem[];
  publishedAt: string;
}

export interface HomeFeed {
  /** Every child this parent may receive information about. */
  children: ChildRef[];
  urgent: FeedItem[];
  needsYou: FeedItem[];
  /** Action posts marked done, so they can be undone. */
  done: FeedItem[];
  /** Optional fees skipped, so they can be undone. */
  skipped: FeedItem[];
  comingUp: FeedItem[];
  /** Info and photos posts (videos included), newest first. */
  feed: FeedItem[];
}
