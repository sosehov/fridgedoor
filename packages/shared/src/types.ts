/** Types shared by the API and the web app. */

export type PostType = 'action' | 'event' | 'info' | 'photos';

export interface ChildRef {
  id: string;
  name: string;
}

/** One card on the parent's home screen. */
export interface FeedItem {
  id: string;
  /** Where the card comes from. */
  kind: 'post' | 'fee' | 'followup';
  /** For posts: the post type. Fees count as actions; follow-ups as urgent. */
  type: PostType;
  title: string;
  /** Short context line, e.g. "Grade 3 · Ms. Chen". */
  context: string;
  children: ChildRef[];
  /** ISO date-time. Due date for actions and fees, start for events. */
  date: string | null;
  urgent: boolean;
  done: boolean;
  /** Events that last the whole day show no time. */
  allDay?: boolean;
  /** Amount in cents, for fees. */
  amountCents?: number;
  amountMayVary?: boolean;
  publishedAt: string;
}

export interface HomeFeed {
  urgent: FeedItem[];
  actionRequired: FeedItem[];
  comingUp: FeedItem[];
  everythingElse: FeedItem[];
  done: FeedItem[];
}
