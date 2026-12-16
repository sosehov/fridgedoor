import { describe, expect, it } from 'vitest';
import { daysUntil } from './dates';
import { buildHomeFeed, dueSoonCount, filterByChild, isOverdue, previewComingUp, unseenPosts } from './home-feed';
import type { FeedItem } from './types';

// Explicit offsets: the rules must give the same answer whatever the machine's time zone.
const now = new Date('2026-12-03T12:00:00-05:00');
const ava = { id: 'ava', name: 'Ava' };
const mila = { id: 'mila', name: 'Mila' };

function item(overrides: Partial<FeedItem>): FeedItem {
  return {
    id: Math.random().toString(36).slice(2),
    kind: 'post',
    type: 'info',
    title: 'Item',
    body: '',
    author: null,
    classNames: [],
    wholeSchool: false,
    children: [],
    date: null,
    urgent: false,
    done: false,
    media: [],
    publishedAt: '2026-12-01T09:00:00-05:00',
    ...overrides,
  };
}

const build = (items: FeedItem[], at = now) => buildHomeFeed(items, [], at);
const ids = (items: FeedItem[]) => items.map((i) => i.id);

describe('Needs you', () => {
  it('lists open actions by due date: overdue first, undated last', () => {
    const home = build([
      item({ id: 'undated', type: 'action' }),
      item({ id: 'later', type: 'action', date: '2026-12-10T23:59:00-05:00' }),
      item({ id: 'overdue', type: 'action', date: '2026-12-01T23:59:00-05:00' }),
      item({ id: 'fee', kind: 'fee', type: 'action', date: '2026-12-04T23:59:00-05:00' }),
    ]);
    expect(ids(home.needsYou)).toEqual(['overdue', 'fee', 'later', 'undated']);
  });

  it('moves done actions to "Done" and skipped fees to "Skipped"', () => {
    const home = build([
      item({ id: 'a', type: 'action', done: true }),
      item({ id: 'fee', kind: 'fee', type: 'action', skipped: true }),
    ]);
    expect(home.needsYou).toEqual([]);
    expect(ids(home.done)).toEqual(['a']);
    expect(ids(home.skipped)).toEqual(['fee']);
    expect(home.feed).toEqual([]);
  });
});

describe('Coming up', () => {
  it('shows events from today to 14 days ahead, soonest first', () => {
    const home = build([
      item({ id: 'day15', type: 'event', date: '2026-12-18T00:00:00-05:00' }),
      item({ id: 'day14', type: 'event', date: '2026-12-17T20:00:00-05:00' }),
      item({ id: 'tomorrow', type: 'event', date: '2026-12-04T09:00:00-05:00' }),
      item({ id: 'this-morning', type: 'event', date: '2026-12-03T08:00:00-05:00' }),
      item({ id: 'yesterday', type: 'event', date: '2026-12-02T23:00:00-05:00' }),
    ]);
    expect(ids(home.comingUp)).toEqual(['this-morning', 'tomorrow', 'day14']);
  });

  it('previews 3 entries and counts the rest', () => {
    const five = ['a', 'b', 'c', 'd', 'e'].map((id) => item({ id }));
    expect(ids(previewComingUp(five, false).visible)).toEqual(['a', 'b', 'c']);
    expect(previewComingUp(five, false).hiddenCount).toBe(2);
    expect(previewComingUp(five, true).visible).toHaveLength(5);
    expect(previewComingUp(five.slice(0, 3), false).hiddenCount).toBe(0);
  });
});

describe('Urgent', () => {
  it('shows urgent items only in the banner', () => {
    const home = build([
      item({ id: 'closure', type: 'event', urgent: true, date: '2026-12-04T00:00:00-05:00' }),
      item({ id: 'absence', kind: 'followup', type: 'action', urgent: true }),
      item({ id: 'notice', type: 'info', urgent: true }),
    ]);
    expect(ids(home.urgent).sort()).toEqual(['absence', 'closure', 'notice']);
    expect(home.needsYou).toEqual([]);
    expect(home.comingUp).toEqual([]);
    expect(home.feed).toEqual([]);
  });
});

describe('Class feed', () => {
  it('has only info and photos posts, newest first', () => {
    const home = build([
      item({ id: 'info', type: 'info', publishedAt: '2026-12-02T13:00:00Z' }),
      item({ id: 'photos', type: 'photos', publishedAt: '2026-12-03T14:00:00Z' }),
      item({ id: 'action', type: 'action', publishedAt: '2026-12-03T15:00:00Z' }),
      item({ id: 'event', type: 'event', date: '2026-12-05T09:00:00-05:00', publishedAt: '2026-12-03T16:00:00Z' }),
      item({ id: 'fee', kind: 'fee', type: 'action' }),
    ]);
    expect(ids(home.feed)).toEqual(['photos', 'info']);
  });

  it('puts every item in exactly one place', () => {
    const inputs = [
      item({ type: 'action' }),
      item({ type: 'action', done: true }),
      item({ kind: 'fee', type: 'action' }),
      item({ kind: 'fee', type: 'action', skipped: true }),
      item({ type: 'event', date: '2026-12-05T10:00:00-05:00' }),
      item({ type: 'event', date: '2026-12-04T10:00:00-05:00', urgent: true }),
      item({ type: 'photos' }),
      item({ type: 'info' }),
      item({ kind: 'followup', type: 'action', urgent: true }),
    ];
    const home = build(inputs);
    const placed = [...home.urgent, ...home.needsYou, ...home.done, ...home.skipped, ...home.comingUp, ...home.feed];
    expect(placed).toHaveLength(inputs.length);
    expect(new Set(placed).size).toBe(inputs.length);
  });

  it('filters by child, keeping posts shared with a sibling', () => {
    const posts = [
      item({ id: 'ava', children: [ava] }),
      item({ id: 'mila', children: [mila] }),
      item({ id: 'both', children: [ava, mila] }),
    ];
    expect(ids(filterByChild(posts, 'mila'))).toEqual(['mila', 'both']);
    expect(filterByChild(posts, null)).toHaveLength(3);
  });
});

describe('To do badge', () => {
  it('counts items due by tomorrow, overdue ones included', () => {
    const needsYou = [
      item({ type: 'action', date: '2026-11-20T23:59:00-05:00' }), // overdue
      item({ type: 'action', date: '2026-12-03T23:59:00-05:00' }), // today
      item({ type: 'action', date: '2026-12-04T23:59:00-05:00' }), // tomorrow
      item({ type: 'action', date: '2026-12-05T00:00:00-05:00' }), // the day after
      item({ type: 'action' }), // no date
    ];
    expect(dueSoonCount(needsYou, now)).toBe(3);
    expect(dueSoonCount(needsYou.slice(3), now)).toBe(0);
  });
});

describe('new posts', () => {
  it('are the posts not seen yet', () => {
    const feed = [item({ id: 'new' }), item({ id: 'old', seen: true }), item({ id: 'done', type: 'action', done: true, seen: true })];
    expect(ids(unseenPosts(feed))).toEqual(['new']);
  });
});

describe('daysUntil', () => {
  it('uses the school’s calendar day, not UTC', () => {
    // 11:59 p.m. Friday in Toronto is already Saturday in UTC.
    expect(daysUntil('2026-12-05T04:59:00Z', now)).toBe(1);
    // 8 p.m. Thursday in Toronto is already Friday in UTC: "now" is still Thursday.
    const evening = new Date('2026-12-04T01:00:00Z');
    expect(daysUntil('2026-12-04T14:00:00Z', evening)).toBe(1);
    expect(daysUntil('2026-12-03T14:00:00Z', evening)).toBe(0);
  });

  it('counts days across clock changes', () => {
    // Clocks go forward on 2027-03-14, so this "tomorrow" is only 23 hours away.
    expect(daysUntil('2027-03-15T00:00:00-04:00', new Date('2027-03-14T00:00:00-05:00'))).toBe(1);
  });
});

describe('isOverdue', () => {
  it('flags open actions past their due date', () => {
    expect(isOverdue(item({ type: 'action', date: '2026-12-01T23:59:00-05:00' }), now)).toBe(true);
  });
  it('does not flag done actions or future ones', () => {
    expect(isOverdue(item({ type: 'action', date: '2026-12-01T23:59:00-05:00', done: true }), now)).toBe(false);
    expect(isOverdue(item({ type: 'action', date: '2026-12-09T23:59:00-05:00' }), now)).toBe(false);
  });
});
