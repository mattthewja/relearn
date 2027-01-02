// Interfaces the application needs from the outside world. Infrastructure
// adapters implement them; use cases depend only on these.
import type { LocalDate } from '../domain/localDate';
import type { Topic } from '../domain/topic';
import type { Settings, Theme } from './settings';

/** Stores the whole list of topics. */
export interface TopicRepository {
  /** Returns the saved topics ([] if none yet). Throws TopicsUnreadableError if the data can't be read. */
  load(): Promise<Topic[]>;
  /** Saves the whole list so a crash can't leave it half written. */
  save(topics: readonly Topic[]): Promise<void>;
}

export interface SettingsRepository {
  /** Returns saved settings, or defaults if there are none or they can't be read. */
  load(): Promise<Settings>;
  save(settings: Settings): Promise<void>;
}

export interface Clock {
  now(): Date;
  today(): LocalDate;
}

export interface IdGenerator {
  /** A new id not in `taken`. */
  next(taken: ReadonlySet<string>): string;
}

/** For putting questions in a random order. */
export interface RandomSource {
  /** From 0 up to, but not including, 1. */
  next(): number;
}

export interface Notifier {
  notify(title: string, body: string): Promise<void>;
}

/**
 * on: the system will start Relearn at sign-in. off: it has no entry for this
 * copy. blocked: the user turned it off in the system's own settings.
 */
export type AutostartState = 'on' | 'off' | 'blocked';

export interface Autostart {
  /** False where starting at sign-in can't be set, such as development builds. */
  isAvailable(): Promise<boolean>;
  state(): Promise<AutostartState>;
  /** Turning it on also lifts a block, so do that only when the user asks. */
  setEnabled(enabled: boolean): Promise<void>;
}

export interface DataLocation {
  /** Show the topics file in the system file manager. */
  revealTopicsFile(): Promise<void>;
}

export interface WindowTheme {
  /** Match the window frame to the theme ("system" follows the computer). */
  apply(theme: Theme): Promise<void>;
}

export interface AppDetails {
  readonly version: string;
  /** Where the data files are kept, for showing to the user. */
  readonly dataFolder: string;
}

export interface AppInfoSource {
  details(): Promise<AppDetails>;
}

/** Topic files the user picks, for backups and moving to another computer. */
export interface TopicFiles {
  /** Ask where to save, then save. Returns the file's name, or null if the user cancelled. */
  save(topics: readonly Topic[], suggestedName: string): Promise<string | null>;
  /** Ask for a file and read it. Null if the user cancelled; throws ImportFileError if it isn't usable. */
  open(): Promise<PickedTopics | null>;
}

export interface PickedTopics {
  readonly fileName: string;
  readonly topics: readonly Topic[];
}
