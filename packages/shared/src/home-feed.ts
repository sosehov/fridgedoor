import { daysUntil } from './dates';
import type { ChildRef, FeedItem, HomeFeed } from './types';

/** How far ahead "Coming up" looks. */
export const COMING_UP_DAYS = 14;

/** How many "Coming up" entries show before "Show N more". */
export const COMING_UP_PREVIEW = 3;

const time = (iso: string | null) => (iso ? new Date(iso).getTime() : Number.MAX_SAFE_INTEGER);
const byDateAsc = (a: FeedItem, b: FeedItem) => time(a.date) - time(b.date);
const byPublishedDesc = (a: FeedItem, b: FeedItem) => time(b.publishedAt) - time(a.publishedAt);

/**
 * Arranges a parent's items into the home screen. Each item appears in exactly
 * one place:
 *
 * - Urgent banner: closures, emergencies, unexplained absences, until done.
 * - To do tab:
 *   - Needs you: open action posts and fees still to pay, by due date, so
 *     overdue ones come first and ones without a date last.
 *   - Done (action posts) and Skipped (optional fees), so they can be undone.
 *   - Coming up: events from today to 14 days ahead, soonest first.
 * - Class feed tab: info and photos posts (videos included), newest first.
 *
 * Events further ahead or already past aren't on the home screen (the calendar
 * will show them, US-09).
 */
export function buildHomeFeed(items: FeedItem[], children: ChildRef[], now: Date = new Date()): HomeFeed {
  const isUrgent = (i: FeedItem) => i.urgent && !i.done;
  const rest = items.filter((i) => !isUrgent(i));
  const isComingUp = (i: FeedItem) => {
    if (i.type !== 'event' || !i.date) return false;
    const days = daysUntil(i.date, now);
    return days >= 0 && days <= COMING_UP_DAYS;
  };

  return {
    children,
    urgent: items.filter(isUrgent).sort(byPublishedDesc),
    needsYou: rest.filter((i) => i.type === 'action' && !i.done && !i.skipped).sort(byDateAsc),
    done: rest.filter((i) => i.type === 'action' && i.done).sort(byDateAsc),
    skipped: rest.filter((i) => i.type === 'action' && i.skipped).sort(byDateAsc),
    comingUp: rest.filter(isComingUp).sort(byDateAsc),
    feed: rest.filter((i) => i.kind === 'post' && (i.type === 'info' || i.type === 'photos')).sort(byPublishedDesc),
  };
}

/** True when an open action's due date has passed. */
export function isOverdue(item: FeedItem, now: Date = new Date()): boolean {
  return item.type === 'action' && !item.done && !!item.date && new Date(item.date) < now;
}

/**
 * How many "Needs you" items are due by tomorrow, overdue ones included.
 * Any at all turn the To do tab's badge red.
 */
export function dueSoonCount(needsYou: FeedItem[], now: Date = new Date()): number {
  return needsYou.filter((i) => i.date && daysUntil(i.date, now) <= 1).length;
}

/** Posts the parent hasn't seen in the class feed yet. */
export function unseenPosts(feed: FeedItem[]): FeedItem[] {
  return feed.filter((i) => i.kind === 'post' && !i.seen);
}

/** The entries "Coming up" shows, and how many are behind "Show N more". */
export function previewComingUp(items: FeedItem[], expanded: boolean): { visible: FeedItem[]; hiddenCount: number } {
  const hiddenCount = Math.max(0, items.length - COMING_UP_PREVIEW);
  return { visible: expanded ? items : items.slice(0, COMING_UP_PREVIEW), hiddenCount };
}

/** Class feed filter. `null` means all children. */
export function filterByChild(items: FeedItem[], childId: string | null): FeedItem[] {
  return childId === null ? items : items.filter((i) => i.children.some((c) => c.id === childId));
}
