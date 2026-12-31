import type { CheckDailyReminder } from '../../application/usecases/checkDailyReminder';

const CHECK_EVERY_MS = 60_000;

/**
 * Runs the daily reminder check on launch, every minute, and when the window
 * becomes visible again. A check missed while the computer slept runs on the
 * next tick after waking. Returns a function that stops it.
 */
export function startReminderScheduler(check: CheckDailyReminder): () => void {
  const tick = () => { check.execute().catch((err) => console.error('Reminder check failed', err)); };
  tick();
  const timer = setInterval(tick, CHECK_EVERY_MS);
  document.addEventListener('visibilitychange', tick);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', tick);
  };
}
