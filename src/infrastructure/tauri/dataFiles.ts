// Calls to the Rust commands that read and write Relearn's data files.
import { invoke } from '@tauri-apps/api/core';

export type DataFileName = 'topics.json' | 'settings.json';

export interface DataFile {
  /** Full path, for messages. */
  readonly location: string;
  /** File contents; null if the file does not exist yet. */
  readonly contents: string | null;
  /** Set when the file exists but could not be read. */
  readonly error: string | null;
}

export const readDataFile = (name: DataFileName) => invoke<DataFile>('read_data', { name });

/** Written to a temporary file, flushed, then renamed over the old one. */
export const writeDataFile = (name: DataFileName, contents: string) => invoke<void>('write_data', { name, contents });

export const revealDataFile = (name: DataFileName) => invoke<void>('reveal_data', { name });

export interface AppInfo {
  /** True in installed builds, false in development. */
  readonly packaged: boolean;
  readonly version: string;
  /** The folder that holds the data files. */
  readonly dataFolder: string;
}

/** Whether the system will start Relearn at sign-in. */
export const startupState = () => invoke<'on' | 'off' | 'blocked'>('startup_state');

export const appInfo = () => invoke<AppInfo>('app_info');
