import type { FeedItem, HomeFeed } from './types';

/** How far ahead "Coming up" looks. */
export const COMING_UP_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

const byDateAsc = (a: FeedItem, b: FeedItem) =>
  (a.date ?? '9999').localeCompare(b.date ?? '9999');
const byPublishedDesc = (a: FeedItem, b: FeedItem) => b.publishedAt.localeCompare(a.publishedAt);

/**
 * Sorts a parent's items into the home screen sections, most important first:
 *
 * 1. Urgent: closures, emergencies, unexplained absences (never hidden when done).
 * 2. Action required: things to do or pay, by due date; overdue ones first.
 * 3. Coming up: events in the next 14 days, soonest first.
 * 4. Everything else: info and photos, newest first. Events further away or
 *    already past also land here, so nothing is lost.
 *
 * Actions marked done move to "done".
 */
export function buildHomeFeed(items: FeedItem[], now: Date = new Date()): HomeFeed {
  const feed: HomeFeed = {
    urgent: [],
    actionRequired: [],
    comingUp: [],
    everythingElse: [],
    done: [],
  };
  const horizon = now.getTime() + COMING_UP_DAYS * DAY_MS;

  for (const item of items) {
    if (item.urgent && !item.done) {
      feed.urgent.push(item);
    } else if (item.type === 'action') {
      (item.done ? feed.done : feed.actionRequired).push(item);
    } else if (item.type === 'event' && item.date) {
      const t = new Date(item.date).getTime();
      if (t >= startOfDay(now) && t <= horizon) feed.comingUp.push(item);
      else feed.everythingElse.push(item);
    } else {
      feed.everythingElse.push(item);
    }
  }

  feed.urgent.sort(byPublishedDesc);
  feed.actionRequired.sort(byDateAsc);
  feed.comingUp.sort(byDateAsc);
  feed.everythingElse.sort(byPublishedDesc);
  feed.done.sort(byPublishedDesc);
  return feed;
}

/** True when an open action's due date has passed. */
export function isOverdue(item: FeedItem, now: Date = new Date()): boolean {
  return item.type === 'action' && !item.done && !!item.date && new Date(item.date) < now;
}

function startOfDay(d: Date): number {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c.getTime();
}
