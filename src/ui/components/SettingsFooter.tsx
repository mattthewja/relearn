import type { SettingsDto } from '../../application/dto';
import { reminderTime } from '../format';

interface Props {
  settings: SettingsDto;
  onOpenAtLoginChange: (enabled: boolean) => void;
}

export function SettingsFooter({ settings, onOpenAtLoginChange }: Props) {
  return (
    <footer>
      <label className="check">
        <input type="checkbox" checked={settings.openAtLogin} disabled={!settings.canChangeOpenAtLogin}
          onChange={(e) => onOpenAtLoginChange(e.target.checked)} />
        <span>Open Relearn when I sign in</span>
      </label>
      <p className="muted">
        Relearn stays in the tray and reminds you once a day from {reminderTime(settings.reminderHour)} when
        something is due.{!settings.canChangeOpenAtLogin && ' Opening at sign-in works in the installed app only.'}
      </p>
    </footer>
  );
}
