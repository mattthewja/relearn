// A local time of day, stored as 24-hour "HH:MM". It is read against the
// computer's own clock and time zone, like LocalDate.

declare const brand: unique symbol;
export type TimeOfDay = string & { readonly [brand]: 'TimeOfDay' };

const PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isTimeOfDay(value: unknown): value is TimeOfDay {
  return typeof value === 'string' && PATTERN.test(value);
}

/** Check and brand an "HH:MM" string. Throws if it is not a valid 24-hour time. */
export function parseTimeOfDay(text: string): TimeOfDay {
  if (!isTimeOfDay(text)) throw new RangeError(`Not an HH:MM time: ${text}`);
  return text;
}

/** Minutes after local midnight. */
export function minutesOf(time: TimeOfDay): number {
  const [h, m] = time.split(':').map(Number) as [number, number];
  return h * 60 + m;
}

/** True once the local clock at `moment` has reached `time` on that day. */
export function hasReached(moment: Date, time: TimeOfDay): boolean {
  return moment.getHours() * 60 + moment.getMinutes() >= minutesOf(time);
}
