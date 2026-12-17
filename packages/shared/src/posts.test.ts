import { describe, expect, it } from 'vitest';
import { schoolDateParts, schoolDateTime } from './dates';
import { postProblems, type PostInput } from './posts';

const input = (overrides: Partial<PostInput>): PostInput => ({
  type: 'info', title: 'Hello', body: '', classIds: ['grade3'], date: null, time: null, ...overrides,
});

describe('postProblems', () => {
  it('needs a type and a title, even for a draft', () => {
    expect(postProblems(input({ type: null, title: '  ' }), false)).toEqual(['type', 'title']);
  });

  it('blocks publishing an Action required or Event without a date', () => {
    expect(postProblems(input({ type: 'action' }), true)).toEqual(['date']);
    expect(postProblems(input({ type: 'event' }), true)).toEqual(['date']);
    expect(postProblems(input({ type: 'action', date: '2026-12-10' }), true)).toEqual([]);
    expect(postProblems(input({ type: 'info' }), true)).toEqual([]);
  });

  it('lets a draft be saved without a date or classes', () => {
    expect(postProblems(input({ type: 'action', classIds: [] }), false)).toEqual([]);
    expect(postProblems(input({ classIds: [] }), true)).toEqual(['classes']);
  });

  it('refuses dates and times that do not exist', () => {
    expect(postProblems(input({ type: 'action', date: '2026-02-30' }), false)).toEqual(['date']);
    expect(postProblems(input({ type: 'event', date: '2026-12-10', time: '25:00' }), true)).toEqual(['time']);
    expect(postProblems(input({ type: 'event', date: '2026-12-10', time: null }), true)).toEqual([]);
  });

  it('limits lengths', () => {
    expect(postProblems(input({ title: 'x'.repeat(201), body: 'x'.repeat(10_001) }), true)).toEqual(['titleTooLong', 'bodyTooLong']);
  });
});

describe('school dates', () => {
  it('turns a date and time on the school clock into the right moment', () => {
    expect(schoolDateTime('2026-12-10', '23:59').toISOString()).toBe('2026-12-11T04:59:00.000Z'); // winter: UTC−5
    expect(schoolDateTime('2026-06-10', '18:30').toISOString()).toBe('2026-06-10T22:30:00.000Z'); // summer: UTC−4
    expect(schoolDateTime('2027-03-14', '00:00').toISOString()).toBe('2027-03-14T05:00:00.000Z'); // day the clocks change
    expect(schoolDateTime('2027-03-14', '12:00').toISOString()).toBe('2027-03-14T16:00:00.000Z');
  });

  it('reads a moment back on the school clock', () => {
    expect(schoolDateParts('2026-12-11T04:59:00.000Z')).toEqual({ date: '2026-12-10', time: '23:59' });
  });
});
