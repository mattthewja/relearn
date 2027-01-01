import type { AboutDto, SettingsDto } from '../../application/dto';
import { isTheme } from '../../application/settings';
import type {
  GetAbout, GetSettings, SetOpenAtLogin, SetReminderTime, SetRemindersOn, SetTheme, SetWeekStart,
} from '../../application/usecases/settingsUseCases';
import { isWeekday } from '../../domain/localDate';
import { isTimeOfDay } from '../../domain/timeOfDay';
import { UserFacingError } from './userFacingError';

export interface SettingsUseCases {
  readonly get: GetSettings;
  readonly setOpenAtLogin: SetOpenAtLogin;
  readonly setReminderTime: SetReminderTime;
  readonly setRemindersOn: SetRemindersOn;
  readonly setTheme: SetTheme;
  readonly setWeekStart: SetWeekStart;
  readonly about: GetAbout;
}

export class SettingsController {
  constructor(private readonly useCases: SettingsUseCases) {}

  get(): Promise<SettingsDto> {
    return this.useCases.get.execute();
  }

  setOpenAtLogin(enabled: boolean): Promise<void> {
    return this.useCases.setOpenAtLogin.execute({ enabled });
  }

  /** `time` is 24-hour "HH:MM", as a time input gives it. */
  setReminderTime(time: string): Promise<void> {
    if (!isTimeOfDay(time)) throw new UserFacingError('Choose a valid time.');
    return this.useCases.setReminderTime.execute({ time });
  }

  setRemindersOn(enabled: boolean): Promise<void> {
    return this.useCases.setRemindersOn.execute({ enabled });
  }

  /** `theme` is "system", "light" or "dark". */
  setTheme(theme: string): Promise<void> {
    if (!isTheme(theme)) throw new UserFacingError('Choose System, Light or Dark.');
    return this.useCases.setTheme.execute({ theme });
  }

  /** `day` is 0 (Sunday) to 6 (Saturday). */
  setWeekStart(day: number): Promise<void> {
    if (!isWeekday(day)) throw new UserFacingError('Choose a day of the week.');
    return this.useCases.setWeekStart.execute({ day });
  }

  about(): Promise<AboutDto> {
    return this.useCases.about.execute();
  }
}
