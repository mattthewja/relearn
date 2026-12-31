// Interfaces the application needs from the outside world. Infrastructure
// adapters implement them; use cases depend only on these.
import type { LocalDate } from '../domain/localDate';
import type { Topic } from '../domain/topic';
import type { Settings } from './settings';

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

export interface Notifier {
  notify(title: string, body: string): Promise<void>;
}

export interface Autostart {
  /** False where starting at sign-in can't be set, such as development builds. */
  isAvailable(): Promise<boolean>;
  setEnabled(enabled: boolean): Promise<void>;
}

export interface DataLocation {
  /** Show the topics file in the system file manager. */
  revealTopicsFile(): Promise<void>;
}
