import type { SettingsDto } from '../dto';
import type { Autostart, SettingsRepository } from '../ports';
import { REMINDER_HOUR } from '../settings';

export class GetSettings {
  constructor(private readonly settings: SettingsRepository, private readonly autostart: Autostart) {}

  async execute(): Promise<SettingsDto> {
    const [settings, available] = await Promise.all([this.settings.load(), this.autostart.isAvailable()]);
    return { openAtLogin: settings.openAtLogin, canChangeOpenAtLogin: available, reminderHour: REMINDER_HOUR };
  }
}

export class SetOpenAtLogin {
  constructor(private readonly settings: SettingsRepository, private readonly autostart: Autostart) {}

  async execute({ enabled }: { readonly enabled: boolean }): Promise<void> {
    if (await this.autostart.isAvailable()) await this.autostart.setEnabled(enabled);
    const settings = await this.settings.load();
    await this.settings.save({ ...settings, openAtLogin: enabled });
  }
}

/** At launch, make the system's start-at-sign-in entry match the setting. */
export class ApplyStartupSettings {
  constructor(private readonly settings: SettingsRepository, private readonly autostart: Autostart) {}

  async execute(): Promise<void> {
    if (!(await this.autostart.isAvailable())) return;
    const settings = await this.settings.load();
    await this.autostart.setEnabled(settings.openAtLogin);
  }
}
