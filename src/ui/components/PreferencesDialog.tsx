import { useEffect, useId, useState } from 'react';
import type { AboutDto, ImportMode, SettingsDto } from '../../application/dto';
import type { TransferController } from '../../interface/controllers/transferController';
import { weekdayName } from '../format';
import { Dialog } from './Dialog';
import { TransferSection } from './TransferSection';

interface Props {
  open: boolean;
  settings: SettingsDto;
  about: AboutDto | null;
  onThemeChange: (theme: string) => Promise<boolean>;
  onWeekStartChange: (day: number) => Promise<boolean>;
  onRemindersOnChange: (enabled: boolean) => Promise<boolean>;
  onReminderTimeChange: (time: string) => Promise<boolean>;
  onOpenAtLoginChange: (enabled: boolean) => Promise<boolean>;
  onShowDataFolder: () => void;
  transfer: TransferController;
  topicCount: number;
  /** False when the topics could not be loaded: nothing can be exported or imported. */
  topicsReady: boolean;
  onImport: (mode: ImportMode) => void;
  onClose: () => void;
}

/** All preferences, grouped in sections. Add new settings as new sections. */
export function PreferencesDialog(props: Props) {
  const { open, settings, about, onClose } = props;
  return (
    <Dialog open={open} title="Preferences" onClose={onClose}>
      <AppearanceSection theme={settings.theme} onChange={props.onThemeChange} />
      <CalendarSection weekStartsOn={settings.weekStartsOn} onChange={props.onWeekStartChange} />
      <ReminderSection settings={settings} onEnabledChange={props.onRemindersOnChange} onTimeChange={props.onReminderTimeChange} />
      <StartupSection settings={settings} onChange={props.onOpenAtLoginChange} />
      <TransferSection transfer={props.transfer} topicCount={props.topicCount} ready={props.topicsReady} onImport={props.onImport} />
      <AboutSection about={about} onShowDataFolder={props.onShowDataFolder} />
      <div className="dialog-actions">
        <button type="button" className="primary" onClick={onClose}>Done</button>
      </div>
    </Dialog>
  );
}

const THEME_CHOICES = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

function AppearanceSection({ theme, onChange }: { theme: string; onChange: (theme: string) => Promise<boolean> }) {
  const name = useId();
  return (
    <section className="pref-section">
      <h3>Appearance</h3>
      <fieldset className="choices">
        <legend>Theme</legend>
        {THEME_CHOICES.map((choice) => (
          <label key={choice.value} className="choice">
            <input type="radio" name={name} value={choice.value} checked={theme === choice.value}
              onChange={() => void onChange(choice.value)} />
            <span>{choice.label}</span>
          </label>
        ))}
      </fieldset>
      <p className="hint">System follows this computer's light or dark setting.</p>
    </section>
  );
}

function CalendarSection({ weekStartsOn, onChange }: { weekStartsOn: number; onChange: (day: number) => Promise<boolean> }) {
  // Kept here too, so quick presses of the arrow keys don't wait for saving.
  const [day, setDay] = useState(weekStartsOn);
  const id = useId();

  useEffect(() => { setDay(weekStartsOn); }, [weekStartsOn]);

  async function change(next: number) {
    setDay(next);
    if (!(await onChange(next))) setDay(weekStartsOn);
  }

  return (
    <section className="pref-section">
      <h3>Calendar</h3>
      <div className="pref-row">
        <label htmlFor={id}>Week starts on</label>
        <select id={id} value={day} onChange={(e) => void change(Number(e.target.value))}>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => <option key={d} value={d}>{weekdayName(d, 'long')}</option>)}
        </select>
      </div>
    </section>
  );
}

interface ReminderProps {
  settings: SettingsDto;
  onEnabledChange: (enabled: boolean) => Promise<boolean>;
  onTimeChange: (time: string) => Promise<boolean>;
}

function ReminderSection({ settings, onEnabledChange, onTimeChange }: ReminderProps) {
  const [time, setTime] = useState(settings.reminderTime);
  const [saved, setSaved] = useState(false);
  const id = useId();

  useEffect(() => { setTime(settings.reminderTime); }, [settings.reminderTime]);

  // A time input reports "" until every part is filled in; save only full times.
  async function change(value: string) {
    setTime(value);
    setSaved(false);
    if (value && value !== settings.reminderTime && (await onTimeChange(value))) setSaved(true);
  }

  return (
    <section className="pref-section">
      <h3>Reminders</h3>
      <label className="check">
        <input type="checkbox" checked={settings.remindersOn} onChange={(e) => void onEnabledChange(e.target.checked)} />
        <span>Remind me once a day when something is due</span>
      </label>
      <div className="pref-row" aria-disabled={!settings.remindersOn}>
        <label htmlFor={id}>Daily reminder at</label>
        <input id={id} type="time" required value={time} disabled={!settings.remindersOn}
          onChange={(e) => void change(e.target.value)} />
        {saved && <span className="saved" role="status">Saved</span>}
      </div>
    </section>
  );
}

function StartupSection({ settings, onChange }: { settings: SettingsDto; onChange: (enabled: boolean) => Promise<boolean> }) {
  return (
    <section className="pref-section">
      <h3>Startup</h3>
      <label className="check">
        <input type="checkbox" checked={settings.openAtLogin} disabled={!settings.canChangeOpenAtLogin}
          onChange={(e) => void onChange(e.target.checked)} />
        <span>Open Relearn when I sign in</span>
      </label>
      <p className="hint">
        {!settings.canChangeOpenAtLogin && 'Opening at sign-in works in the installed app only.'}
        {settings.canChangeOpenAtLogin && {
          none: 'Relearn starts in the tray, so it can remind you without opening a window.',
          blocked: 'Turned off in your computer’s startup settings. Tick the box to turn it on again.',
          failed: 'Relearn couldn’t set itself to open at sign-in. Tick the box to try again.',
        }[settings.openAtLoginProblem ?? 'none']}
      </p>
    </section>
  );
}

function AboutSection({ about, onShowDataFolder }: { about: AboutDto | null; onShowDataFolder: () => void }) {
  return (
    <section className="pref-section">
      <h3>About</h3>
      <dl className="about">
        <dt>Version</dt>
        <dd>{about?.version ?? '…'}</dd>
        <dt>License</dt>
        <dd>MIT</dd>
        <dt>Data folder</dt>
        <dd>{about?.dataFolder ?? '…'}</dd>
      </dl>
      <div>
        <button type="button" onClick={onShowDataFolder}>Open data folder</button>
      </div>
    </section>
  );
}
