import type { SettingsRepository } from '../../application/ports';
import { DEFAULT_SETTINGS, isTheme, type Settings } from '../../application/settings';
import { isLocalDate, isWeekday } from '../../domain/localDate';
import { isTimeOfDay } from '../../domain/timeOfDay';
import { readDataFile, writeDataFile } from './dataFiles';

export class TauriSettingsRepository implements SettingsRepository {
  async load(): Promise<Settings> {
    try {
      const file = await readDataFile('settings.json');
      if (file.contents === null) return DEFAULT_SETTINGS;
      const saved = JSON.parse(file.contents) as Record<string, unknown>;
      return {
        openAtLogin: typeof saved.openAtLogin === 'boolean' ? saved.openAtLogin : DEFAULT_SETTINGS.openAtLogin,
        remindersOn: typeof saved.remindersOn === 'boolean' ? saved.remindersOn : DEFAULT_SETTINGS.remindersOn,
        reminderTime: isTimeOfDay(saved.reminderTime) ? saved.reminderTime : DEFAULT_SETTINGS.reminderTime,
        theme: isTheme(saved.theme) ? saved.theme : DEFAULT_SETTINGS.theme,
        weekStartsOn: isWeekday(saved.weekStartsOn) ? saved.weekStartsOn : DEFAULT_SETTINGS.weekStartsOn,
        lastNotified: isLocalDate(saved.lastNotified) ? saved.lastNotified : null,
      };
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  save(settings: Settings): Promise<void> {
    return writeDataFile('settings.json', JSON.stringify(settings, null, 2));
  }
}
