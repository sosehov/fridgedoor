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

const wallClockParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: SCHOOL_TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/** The school's wall clock at `date`: "2026-12-10" and "18:30". */
export function schoolDateParts(date: string | Date): { date: string; time: string } {
  const parts = wallClockParts.formatToParts(new Date(date));
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

/**
 * The moment the school's clock shows `date` ("2026-12-10") at `time`
 * ("18:30"), whatever the server's own time zone. Handles clock changes.
 */
export function schoolDateTime(date: string, time: string): Date {
  const [y, mo, d] = date.split('-').map(Number) as [number, number, number];
  const [h, mi] = time.split(':').map(Number) as [number, number];
  const wanted = Date.UTC(y, mo - 1, d, h, mi);
  // Guess with the offset at that moment, then correct once in case the guess crossed a clock change.
  let guess = wanted - offsetAt(new Date(wanted));
  guess = wanted - offsetAt(new Date(guess));
  return new Date(guess);
}

/** How far the school's clock is ahead of UTC at `instant`, in ms (negative in Toronto). */
function offsetAt(instant: Date): number {
  const { date, time } = schoolDateParts(instant);
  const [y, mo, d] = date.split('-').map(Number) as [number, number, number];
  const [h, mi] = time.split(':').map(Number) as [number, number];
  return Date.UTC(y, mo - 1, d, h, mi) - Math.floor(instant.getTime() / 60000) * 60000;
}
