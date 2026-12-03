import { describe, expect, it } from 'vitest';
import { buildHomeFeed, isOverdue } from './home-feed';
import type { FeedItem } from './types';

const now = new Date('2026-12-03T12:00:00');

function item(overrides: Partial<FeedItem>): FeedItem {
  return {
    id: overrides.id ?? Math.random().toString(36).slice(2),
    kind: 'post',
    type: 'info',
    title: 'Item',
    context: '',
    children: [],
    date: null,
    urgent: false,
    done: false,
    publishedAt: '2026-12-01T09:00:00',
    ...overrides,
  };
}

describe('buildHomeFeed', () => {
  it('puts open actions in "Action required", soonest due first', () => {
    const feed = buildHomeFeed(
      [
        item({ id: 'later', type: 'action', date: '2026-12-10T23:59:00' }),
        item({ id: 'sooner', type: 'action', date: '2026-12-04T23:59:00' }),
      ],
      now,
    );
    expect(feed.actionRequired.map((i) => i.id)).toEqual(['sooner', 'later']);
  });

  it('moves done actions out of "Action required"', () => {
    const feed = buildHomeFeed([item({ id: 'a', type: 'action', done: true })], now);
    expect(feed.actionRequired).toHaveLength(0);
    expect(feed.done.map((i) => i.id)).toEqual(['a']);
  });

  it('shows events in the next 14 days under "Coming up"', () => {
    const feed = buildHomeFeed(
      [
        item({ id: 'soon', type: 'event', date: '2026-12-10T18:30:00' }),
        item({ id: 'far', type: 'event', date: '2027-01-30T09:00:00' }),
        item({ id: 'past', type: 'event', date: '2026-11-20T09:00:00' }),
      ],
      now,
    );
    expect(feed.comingUp.map((i) => i.id)).toEqual(['soon']);
    expect(feed.everythingElse.map((i) => i.id).sort()).toEqual(['far', 'past']);
  });

  it('includes events later today', () => {
    const feed = buildHomeFeed([item({ id: 'tonight', type: 'event', date: '2026-12-03T18:00:00' })], now);
    expect(feed.comingUp.map((i) => i.id)).toEqual(['tonight']);
  });

  it('always puts urgent items first, whatever their type', () => {
    const feed = buildHomeFeed([item({ id: 'closure', type: 'info', urgent: true })], now);
    expect(feed.urgent.map((i) => i.id)).toEqual(['closure']);
    expect(feed.everythingElse).toHaveLength(0);
  });

  it('never loses an item: every input lands in exactly one section', () => {
    const inputs = [
      item({ type: 'action' }),
      item({ type: 'action', done: true }),
      item({ type: 'event', date: '2026-12-05T10:00:00' }),
      item({ type: 'event', date: null }),
      item({ type: 'photos' }),
      item({ type: 'info', urgent: true }),
    ];
    const feed = buildHomeFeed(inputs, now);
    const total = Object.values(feed).reduce((n, list) => n + list.length, 0);
    expect(total).toBe(inputs.length);
  });
});

describe('isOverdue', () => {
  it('flags open actions past their due date', () => {
    expect(isOverdue(item({ type: 'action', date: '2026-12-01T23:59:00' }), now)).toBe(true);
  });
  it('does not flag done actions or future ones', () => {
    expect(isOverdue(item({ type: 'action', date: '2026-12-01T23:59:00', done: true }), now)).toBe(false);
    expect(isOverdue(item({ type: 'action', date: '2026-12-09T23:59:00' }), now)).toBe(false);
  });
});
