import type { LocalDate } from '../domain/localDate';

export interface Settings {
  readonly openAtLogin: boolean;
  /** The day the last daily reminder was shown. */
  readonly lastNotified: LocalDate | null;
}

export const DEFAULT_SETTINGS: Settings = { openAtLogin: true, lastNotified: null };

/** The daily reminder appears from this hour, local time. */
export const REMINDER_HOUR = 9;
