// Local calendar dates, stored as "YYYY-MM-DD" strings.
// Never use toISOString() here: it converts to UTC and can shift the day.

/** The fixed review steps, in order. `stage` counts how many are finished. */
export const STEPS = [{ days: 1 }, { days: 3 }, { days: 7 }, { months: 1 }];

/** Last stage: all fixed steps done, the user picks every later date. */
export const LAST_STAGE = STEPS.length;

const pad = (n) => String(n).padStart(2, '0');

/** Format a Date as a local "YYYY-MM-DD" string. Defaults to today. */
export function iso(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Parse "YYYY-MM-DD" into a Date at local midnight. */
export function parse(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) throw new Error(`Not a YYYY-MM-DD date: ${text}`);
  const [, y, m, d] = match.map(Number);
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) {
    throw new Error(`Not a real date: ${text}`);
  }
  return date;
}

/**
 * Add `{ days }` or `{ months }` to a "YYYY-MM-DD" date.
 * A month step lands on the same day next month, or on that month's
 * last day if it is shorter (Jan 31 + 1 month = Feb 28 or 29).
 */
export function plus(text, { days = 0, months = 0 }) {
  const date = parse(text);
  if (months) {
    const day = date.getDate();
    date.setDate(1);
    date.setMonth(date.getMonth() + months);
    const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(day, lastDay));
  }
  if (days) date.setDate(date.getDate() + days);
  return iso(date);
}

/**
 * The next due date for a topic at `stage` last studied on `last`,
 * or null once the fixed steps are done and the user must pick a date.
 */
export function dueFor(stage, last) {
  return stage < LAST_STAGE ? plus(last, STEPS[stage]) : null;
}
