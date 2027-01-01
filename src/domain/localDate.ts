// A local calendar date, stored as "YYYY-MM-DD".
// Never use toISOString() for these: it converts to UTC and can shift the day.

declare const brand: unique symbol;
export type LocalDate = string & { readonly [brand]: 'LocalDate' };

export interface DateStep {
  readonly days?: number;
  readonly months?: number;
}

const PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const pad = (n: number) => String(n).padStart(2, '0');

/** The local calendar date of a moment. */
export function localDateOf(moment: Date): LocalDate {
  return `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}` as LocalDate;
}

/** The Date at local midnight of a "YYYY-MM-DD" string, or null if it is not a real date. */
function toDate(text: string): Date | null {
  const match = PATTERN.exec(text);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(y, m - 1, d);
  const real = date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
  return real ? date : null;
}

export function isLocalDate(value: unknown): value is LocalDate {
  return typeof value === 'string' && toDate(value) !== null;
}

/** Check and brand a "YYYY-MM-DD" string. Throws if it is not a real date. */
export function parseLocalDate(text: string): LocalDate {
  if (!isLocalDate(text)) throw new RangeError(`Not a YYYY-MM-DD date: ${text}`);
  return text;
}

/**
 * Add days or months. A month step lands on the same day next month, or on
 * that month's last day if it is shorter (Jan 31 + 1 month = Feb 28 or 29).
 */
export function addToDate(date: LocalDate, { days = 0, months = 0 }: DateStep): LocalDate {
  const d = toDate(date)!;
  if (months) {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + months);
    const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(day, lastDay));
  }
  if (days) d.setDate(d.getDate() + days);
  return localDateOf(d);
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  return Math.round((toDate(to)!.getTime() - toDate(from)!.getTime()) / 86_400_000);
}

/** Day of the week: 0 is Sunday, 6 is Saturday. */
export function weekdayOf(date: LocalDate): number {
  return toDate(date)!.getDay();
}

/** Number of days in a month (1 = January). */
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** The date for a year, month (1 = January) and day. Throws if it is not a real date. */
export function dateFrom(year: number, month: number, day: number): LocalDate {
  return parseLocalDate(`${String(year).padStart(4, '0')}-${pad(month)}-${pad(day)}`);
}

/** A day of the week: 0 is Sunday, 6 is Saturday, as `weekdayOf` returns. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export function isWeekday(value: unknown): value is Weekday {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 6;
}
