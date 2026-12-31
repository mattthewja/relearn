import type { TimeOfDay } from '../../domain/timeOfDay';
import type { AboutDto, SettingsDto } from '../dto';
import type { AppInfoSource, Autostart, SettingsRepository, WindowTheme } from '../ports';
import type { Settings, Theme } from '../settings';

export class GetSettings {
  constructor(private readonly settings: SettingsRepository, private readonly autostart: Autostart) {}

  async execute(): Promise<SettingsDto> {
    const [settings, available] = await Promise.all([this.settings.load(), this.autostart.isAvailable()]);
    return {
      openAtLogin: settings.openAtLogin,
      canChangeOpenAtLogin: available,
      remindersOn: settings.remindersOn,
      reminderTime: settings.reminderTime,
      theme: settings.theme,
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

export class SetTheme {
  constructor(private readonly settings: SettingsRepository, private readonly window: WindowTheme) {}

  async execute({ theme }: { readonly theme: Theme }): Promise<void> {
    await update(this.settings, { theme });
    await this.window.apply(theme);
  }
}

export class SetOpenAtLogin {
  constructor(private readonly settings: SettingsRepository, private readonly autostart: Autostart) {}

  async execute({ enabled }: { readonly enabled: boolean }): Promise<void> {
    if (await this.autostart.isAvailable()) await this.autostart.setEnabled(enabled);
    await update(this.settings, { openAtLogin: enabled });
  }
}

/**
 * At launch, make the system match the settings: the start-at-sign-in entry
 * and the window frame's theme. Each part is tried even if another fails.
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
      (async () => { if (await this.autostart.isAvailable()) await this.autostart.setEnabled(settings.openAtLogin); })(),
    ]);
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (failed) throw failed.reason;
  }
}

export class GetAbout {
  constructor(private readonly info: AppInfoSource) {}

  async execute(): Promise<AboutDto> {
    const { version, dataFolder } = await this.info.details();
    return { version, dataFolder };
  }
}
