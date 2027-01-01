import { DomainError } from './errors';
import { addToDate, daysBetween, type DateStep, type LocalDate } from './localDate';

/** The fixed review steps, in order. A topic's `stage` counts how many are finished. */
export const STEPS: readonly DateStep[] = [{ days: 1 }, { days: 3 }, { days: 7 }, { months: 1 }];

/** All fixed steps done: from here on the user chooses every wait. */
export const LAST_STAGE = STEPS.length;

export type Stage = 0 | 1 | 2 | 3 | 4;

export function isStage(value: unknown): value is Stage {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= LAST_STAGE;
}

/** When a topic at `stage`, last studied on `last`, is next due; null once the user chooses the wait. */
export function dueFor(stage: Stage, last: LocalDate): LocalDate | null {
  const step = STEPS[stage];
  return step ? addToDate(last, step) : null;
}

export const WAIT_UNITS = ['days', 'weeks', 'months', 'years'] as const;
export type WaitUnit = (typeof WAIT_UNITS)[number];

/** How long until the next review, as the user chooses it after the fixed steps. */
export interface Wait {
  readonly count: number;
  readonly unit: WaitUnit;
}

const MAX_WAIT_YEARS = 10;

/** The day a wait from `day` ends. It can be 1 day to 10 years. */
export function dateAfter(day: LocalDate, { count, unit }: Wait): LocalDate {
  const steps: Record<WaitUnit, DateStep> = {
    days: { days: count }, weeks: { days: count * 7 }, months: { months: count }, years: { months: count * 12 },
  };
  // No unit is shorter than a day, so a larger count is always too long.
  const ends = Number.isInteger(count) && count >= 1 && count <= MAX_WAIT_YEARS * 366 ? addToDate(day, steps[unit]) : null;
  if (ends === null || ends > addToDate(day, { months: MAX_WAIT_YEARS * 12 })) {
    throw new DomainError(`The next review can be 1 day to ${MAX_WAIT_YEARS} years away.`);
  }
  return ends;
}

const DAYS_PER_MONTH = 30.44;

/** `factor` times the time between two days, in whole months: at least 1 month and at most 1 year. */
export function suggestWait(from: LocalDate, to: LocalDate, factor: number): Wait {
  const months = Math.round((daysBetween(from, to) * factor) / DAYS_PER_MONTH);
  return { count: Math.min(12, Math.max(1, months)), unit: 'months' };
}
