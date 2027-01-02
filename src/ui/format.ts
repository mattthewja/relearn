// Turning DTO data into words for the screen.
import type { ChangeDto, ScoreDto, SubjectFilter, TopicDto } from '../application/dto';

/** What was done on a topic, or that a review is due, in words. */
export const KIND_LABELS = { studied: 'Studied', good: 'Good', hard: 'Hard', forgot: 'Forgot', due: 'Due' } as const;

const STEP_WAITS = ['1-day', '3-day', '1-week', '1-month'];

/** "YYYY-MM-DD" as a local Date, for display only. */
function toDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

/** With the year, if `today` is given and is in another one. */
export function longDate(iso: string, today = iso): string {
  return toDate(iso).toLocaleDateString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric', ...(iso.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
  });
}

/** A weekday's name in the user's language; 0 is Sunday. */
export function weekdayName(weekday: number, style: 'short' | 'long'): string {
  // Jan 3, 2027 is a Sunday.
  return new Date(2027, 0, 3 + weekday).toLocaleDateString(undefined, { weekday: style });
}

export function shortDate(iso: string, today: string): string {
  const date = toDate(iso);
  const sameYear = date.getFullYear() === toDate(today).getFullYear();
  return date.toLocaleDateString(undefined, {
    weekday: 'short', month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }),
  });
}

/** Days from today as words: "today", "tomorrow", "in 3 days", "2 days ago". */
export function relativeDays(days: number): string {
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

export function daysFrom(today: string, iso: string): number {
  return Math.round((toDate(iso).getTime() - toDate(today).getTime()) / 86_400_000);
}

/** The wait of the step a topic is on, e.g. "3-day"; null after the fixed steps. */
export function stepWait(topic: TopicDto): string | null {
  return topic.onFixedSteps ? STEP_WAITS[topic.stage] ?? null : null;
}

export function reviewName(topic: TopicDto): string {
  const wait = stepWait(topic);
  return wait ? `${wait} review` : 'long-term review';
}

/** A 24-hour "HH:MM" time in the user's own format, e.g. "6:30 PM" or "18:30". */
export function clockTime(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/** "1 topic", "5 topics". */
export function countTopics(count: number): string {
  return count === 1 ? '1 topic' : `${count} topics`;
}

/** "1 question", "5 questions". */
export function countQuestions(count: number): string {
  return count === 1 ? '1 question' : `${count} questions`;
}

/** "1 review", "12 answers". */
export const countResults = (count: number, noun: 'review' | 'answer') => `${count} ${noun}${count === 1 ? '' : 's'}`;

/** A day for a graph's axis: "3 Jan", or with the year when the graph is longer than one. */
export function dayMonth(iso: string, from: string, to: string): string {
  return toDate(iso).toLocaleDateString(undefined, daysFrom(from, to) > 400 ? { month: 'short', year: 'numeric' } : { month: 'short', day: 'numeric' });
}

/** A day, "28 Dec – 3 Jan", or "January 2027". */
export function periodText(from: string, to: string, unit: 'day' | 'week' | 'month', today: string): string {
  if (unit === 'day') return shortDate(from, today);
  if (unit === 'month') return toDate(from).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  return from === to ? dayMonth(from, from, to) : `${dayMonth(from, from, to)} – ${dayMonth(to, from, to)}`;
}

export const ANSWER_LABELS = { missed: 'Missed', partly: 'Partly', got: 'Got it' } as const;

/** "7½ of 10 · 75%", and how many were left when stopping early. */
export function scoreText({ points, answered, percent }: ScoreDto, unanswered = 0): string {
  const whole = Math.floor(points);
  const shown = points === whole ? `${whole}` : `${whole || ''}½`;
  return `${shown} of ${answered} · ${percent}%${unanswered > 0 ? ` · ${unanswered} not answered` : ''}`;
}

/** To end a sentence with what the lists are limited to: " in Biology", or nothing. */
export function withinSubject(filter: SubjectFilter): string {
  if (filter === null) return '';
  return filter.name === null ? ' without a subject' : ` in ${filter.name}`;
}

/** The toast message for a change. */
export function describeChange(change: ChangeDto, today: string): string {
  // Days are hard to picture for the long waits, so those show the date.
  const when = (due: string) => (daysFrom(today, due) > 31 ? shortDate(due, today) : relativeDays(daysFrom(today, due)));
  switch (change.kind) {
    case 'added': // studied a while ago: already waiting for review
      return `Added “${change.name}”. Due ${change.due <= today ? 'now' : when(change.due)}.`;
    case 'reviewed':
      if (change.due <= today) return `“${change.name}” is due now.`; // logged on an earlier day
      if (change.rating === 'forgot') return `“${change.name}” starts over. Due ${when(change.due)}.`;
      return `“${change.name}” is next due ${when(change.due)}.`;
    case 'date-set': return `“${change.name}” is next due ${shortDate(change.due, today)}.`;
    case 'restarted': return `“${change.name}” restarted. Due ${when(change.due)}.`;
    case 'renamed': return `Renamed to “${change.name}”.`;
    case 'subject-set':
      return change.subject ? `“${change.name}” is now in ${change.subject}.` : `“${change.name}” has no subject now.`;
    case 'subject-recolored': return `Changed the color of ${change.subject}.`;
    case 'notes-saved': return `Notes saved for “${change.name}”.`;
    case 'notes-removed': return `Notes removed from “${change.name}”.`;
    case 'recall-deleted': return `Deleted what you wrote about “${change.name}”.`;
    case 'review-note-saved': return `Note saved for “${change.name}”.`;
    case 'review-note-removed': return `Note removed from “${change.name}”.`;
    case 'archived':
      return change.archived ? `Archived “${change.name}”.` : `“${change.name}” is back. Due ${change.due <= today ? 'now' : when(change.due)}.`;
    case 'subject-archived':
      return `${change.archived ? 'Archived' : 'Restored'} ${countTopics(change.count)} in ${change.subject}.`;
    case 'question-added': return `Question added to “${change.name}”.`;
    case 'question-changed': return `Question changed in “${change.name}”.`;
    case 'question-deleted': return `Question deleted from “${change.name}”.`;
    case 'studied-questions': return `Answers saved for “${change.name}”.`;
    case 'deleted': return `Deleted “${change.name}”.`;
    case 'imported':
      return change.mode === 'replace'
        ? `Your topics were replaced with ${countTopics(change.count)}.`
        : `Added ${countTopics(change.count)}.`;
    case 'undone': return change.review?.recall || change.review?.note ? 'Undone. What you wrote is back in the review.' : 'Undone.';
  }
}
