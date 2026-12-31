import { hasReached } from '../../domain/timeOfDay';
import { sectionOf } from '../../domain/topic';
import type { Clock, Notifier, SettingsRepository } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';

/**
 * Show at most one reminder a day, from the user's chosen time on the
 * computer's clock, and only when something is due. Safe to call often: on launch, on a timer and on wake.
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
    const settings = await this.settings.load();
    if (!settings.remindersOn) return false;
    if (!hasReached(this.clock.now(), settings.reminderTime)) return false;
    const today = this.clock.today();
    if (settings.lastNotified === today) return false;
    const due = this.workspace.all.filter((t) => sectionOf(t, today) === 'due').length;
    if (due === 0) return false;
    await this.settings.save({ ...settings, lastNotified: today });
    await this.notifier.notify('Relearn', due === 1 ? '1 topic is due for review.' : `${due} topics are due for review.`);
    return true;
  }
}
