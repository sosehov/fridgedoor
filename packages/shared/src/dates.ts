/**
 * "Today" and "tomorrow" mean the school's calendar day, wherever the server
 * or the parent's phone happens to be.
 */
export const SCHOOL_TIME_ZONE = 'America/Toronto';

const DAY_MS = 24 * 60 * 60 * 1000;

const dayParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: SCHOOL_TIME_ZONE,
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
});

/** The school's calendar day as a day number, so two days can be subtracted. */
function dayNumber(date: Date): number {
  const parts = dayParts.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return Date.UTC(get('year'), get('month') - 1, get('day')) / DAY_MS;
}

/** Calendar days from `now` to `date`: 0 is today, 1 tomorrow, -1 yesterday. */
export function daysUntil(date: string | Date, now: Date = new Date()): number {
  return dayNumber(new Date(date)) - dayNumber(now);
}
