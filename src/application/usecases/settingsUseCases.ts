import type { Weekday } from '../../domain/localDate';
import type { TimeOfDay } from '../../domain/timeOfDay';
import type { AboutDto, SettingsDto } from '../dto';
import type { AppInfoSource, Autostart, AutostartState, SettingsRepository, WindowTheme } from '../ports';
import type { Settings, Theme } from '../settings';

export class GetSettings {
  constructor(private readonly settings: SettingsRepository, private readonly autostart: Autostart) {}

  async execute(): Promise<SettingsDto> {
    const [settings, available] = await Promise.all([this.settings.load(), this.autostart.isAvailable()]);
    const wanted = settings.openAtLogin;
    // Not being able to read it must not keep the other settings from loading.
    const state: AutostartState = available ? await this.autostart.state().catch(() => 'off') : 'on';
    return {
      openAtLogin: wanted && state === 'on',
      openAtLoginProblem: !wanted || state === 'on' ? null : state === 'blocked' ? 'blocked' : 'failed',
      canChangeOpenAtLogin: available,
      remindersOn: settings.remindersOn,
      reminderTime: settings.reminderTime,
      theme: settings.theme,
      weekStartsOn: settings.weekStartsOn,
    };
  }
}

async function update(settings: SettingsRepository, change: Partial<Settings>): Promise<void> {
  await settings.save({ ...(await settings.load()), ...change });
}

/**
 * Change when the daily reminder appears. If today's reminder was already
 * shown, the new time applies from tomorrow; otherwise it applies today.
 */
export class SetReminderTime {
  constructor(private readonly settings: SettingsRepository) {}

  execute({ time }: { readonly time: TimeOfDay }): Promise<void> {
    return update(this.settings, { reminderTime: time });
  }
}

/** Turn the daily reminder on or off. Turning it on can remind today. */
export class SetRemindersOn {
  constructor(private readonly settings: SettingsRepository) {}

  execute({ enabled }: { readonly enabled: boolean }): Promise<void> {
    return update(this.settings, { remindersOn: enabled });
  }
}

/** Change the calendar's first day of the week. Schedules don't depend on it. */
export class SetWeekStart {
  constructor(private readonly settings: SettingsRepository) {}

  execute({ day }: { readonly day: Weekday }): Promise<void> {
    return update(this.settings, { weekStartsOn: day });
  }
}

export class SetTheme {
  constructor(private readonly settings: SettingsRepository, private readonly window: WindowTheme) {}

  async execute({ theme }: { readonly theme: Theme }): Promise<void> {
    await update(this.settings, { theme });
    await this.window.apply(theme);
  }
}

/** Turn starting at sign-in on or off, and check that the system took it. */
async function applyAutostart(autostart: Autostart, enabled: boolean): Promise<void> {
  await autostart.setEnabled(enabled);
  if (enabled && (await autostart.state()) !== 'on') throw new Error("Relearn couldn't be set to open at sign-in.");
}

export class SetOpenAtLogin {
  constructor(private readonly settings: SettingsRepository, private readonly autostart: Autostart) {}

  async execute({ enabled }: { readonly enabled: boolean }): Promise<void> {
    if (await this.autostart.isAvailable()) await applyAutostart(this.autostart, enabled);
    await update(this.settings, { openAtLogin: enabled });
  }
}

/**
 * At launch, make the system match the settings: the start-at-sign-in entry
 * and the window frame's theme. Each part is tried even if another fails.
 * If the user turned Relearn off in the system's own settings, that stays.
 */
export class ApplyStartupSettings {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly autostart: Autostart,
    private readonly window: WindowTheme,
  ) {}

  async execute(): Promise<void> {
    const settings = await this.settings.load();
    const results = await Promise.allSettled([
      this.window.apply(settings.theme),
      this.applyOpenAtLogin(settings.openAtLogin),
    ]);
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (failed) throw failed.reason;
  }

  private async applyOpenAtLogin(wanted: boolean): Promise<void> {
    if (!(await this.autostart.isAvailable())) return;
    const state = await this.autostart.state();
    if (wanted ? state === 'off' : state !== 'off') await applyAutostart(this.autostart, wanted);
  }
}

export class GetAbout {
  constructor(private readonly info: AppInfoSource) {}

  async execute(): Promise<AboutDto> {
    const { version, dataFolder } = await this.info.details();
    return { version, dataFolder };
  }
}
