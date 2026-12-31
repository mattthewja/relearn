import { sectionOf } from '../../domain/topic';
import type { Clock, Notifier, SettingsRepository } from '../ports';
import { REMINDER_HOUR } from '../settings';
import type { TopicWorkspace } from '../topicWorkspace';

/**
 * Show at most one reminder a day, from REMINDER_HOUR, and only when
 * something is due. Safe to call often: on launch, on a timer and on wake.
 */
export class CheckDailyReminder {
  constructor(
    private readonly workspace: TopicWorkspace,
    private readonly settings: SettingsRepository,
    private readonly notifier: Notifier,
    private readonly clock: Clock,
  ) {}

  /** Returns true if a reminder was shown. */
  async execute(): Promise<boolean> {
    if (this.workspace.loadState.status !== 'ready') return false;
    if (this.clock.now().getHours() < REMINDER_HOUR) return false;
    const today = this.clock.today();
    const settings = await this.settings.load();
    if (settings.lastNotified === today) return false;
    const due = this.workspace.all.filter((t) => sectionOf(t, today) === 'due').length;
    if (due === 0) return false;
    await this.settings.save({ ...settings, lastNotified: today });
    await this.notifier.notify('Relearn', due === 1 ? '1 topic is due for review.' : `${due} topics are due for review.`);
    return true;
  }
}
