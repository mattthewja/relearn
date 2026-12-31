import { addToDate, type DateStep, type LocalDate } from './localDate';

/** The fixed review steps, in order. A topic's `stage` counts how many are finished. */
export const STEPS: readonly DateStep[] = [{ days: 1 }, { days: 3 }, { days: 7 }, { months: 1 }];

/** All fixed steps done: from here on the user picks every date. */
export const LAST_STAGE = STEPS.length;

export type Stage = 0 | 1 | 2 | 3 | 4;

export function isStage(value: unknown): value is Stage {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= LAST_STAGE;
}

/** When a topic at `stage`, last studied on `last`, is next due; null once the user must pick. */
export function dueFor(stage: Stage, last: LocalDate): LocalDate | null {
  const step = STEPS[stage];
  return step ? addToDate(last, step) : null;
}
