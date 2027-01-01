import type { LocalDate, Weekday } from '../domain/localDate';
import type { TimeOfDay } from '../domain/timeOfDay';

/** "system" follows the computer's light or dark setting. */
export type Theme = 'system' | 'light' | 'dark';
export const THEMES: readonly Theme[] = ['system', 'light', 'dark'];

export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (THEMES as readonly string[]).includes(value);
}

export interface Settings {
  readonly openAtLogin: boolean;
  /** False turns the daily reminder off. */
  readonly remindersOn: boolean;
  /** The daily reminder appears from this local time. */
  readonly reminderTime: TimeOfDay;
  readonly theme: Theme;
  /** The first day of each week in the calendar. */
  readonly weekStartsOn: Weekday;
  /** The day the last daily reminder was shown. */
  readonly lastNotified: LocalDate | null;
}

export const DEFAULT_SETTINGS: Settings = {
  openAtLogin: true,
  remindersOn: true,
  reminderTime: '09:00' as TimeOfDay,
  theme: 'system',
  weekStartsOn: 1,
  lastNotified: null,
};
