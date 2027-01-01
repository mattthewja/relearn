// The Topic entity and the rules for changing it. Pure functions: each
// returns a new topic and never changes the one passed in.
import { DomainError } from './errors';
import { isLocalDate, type LocalDate } from './localDate';
import { dueFor, isStage, LAST_STAGE, type Stage } from './schedule';

export type TopicId = string;

export interface Topic {
  readonly id: TopicId;
  readonly name: string;
  /** The day the topic was last studied or reviewed. */
  readonly last: LocalDate;
  readonly stage: Stage;
  /** Next review date; null while the user still has to pick one. */
  readonly due: LocalDate | null;
  readonly notes?: string;
  /** What was done on which day, oldest first. Left out when empty (data from before it was kept). */
  readonly history?: readonly HistoryEntry[];
}

/** How a review went. */
export type Rating = 'forgot' | 'hard' | 'good';
export const RATINGS: readonly Rating[] = ['forgot', 'hard', 'good'];

/** "studied": added or restarted; otherwise a review and its rating. */
export type HistoryResult = 'studied' | Rating;
const HISTORY_RESULTS: readonly string[] = ['studied', ...RATINGS];

export interface HistoryEntry {
  readonly date: LocalDate;
  readonly result: HistoryResult;
  /** What the user wrote from memory in this review. Left out when empty. */
  readonly recall?: string;
  /** What the user wants to work on after this review. Left out when empty; never on "studied". */
  readonly note?: string;
}

function withHistory(topic: Topic, entry: HistoryEntry): Topic {
  return { ...topic, history: [...(topic.history ?? []), entry] };
}

/** A topic's place on the calendar: something done that day, or a review due. */
export interface DayMark {
  readonly date: LocalDate;
  readonly kind: HistoryResult | 'due';
}

/**
 * Every calendar day a topic belongs to: what was done, oldest first, then the
 * waiting review on its due date, or on today if it is late. A topic waiting
 * for the user to pick a date has no due mark.
 */
export function dayMarks(topic: Topic, today: LocalDate): DayMark[] {
  const done = (topic.history ?? []).map(({ date, result }): DayMark => ({ date, kind: result }));
  if (topic.due === null) return done;
  return [...done, { date: topic.due < today ? today : topic.due, kind: 'due' }];
}

/** Which list a topic belongs in. */
export type Section = 'due' | 'pick' | 'later';

export const MAX_NAME_LENGTH = 200;
export const MAX_NOTES_LENGTH = 5000;
export const MAX_RECALL_LENGTH = 5000;
export const MAX_REVIEW_NOTE_LENGTH = 500;

/** What the user wrote in a review. */
export interface ReviewText {
  /** What they remembered. */
  readonly recall?: string;
  /** What to work on next. */
  readonly note?: string;
}

function cleanName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) throw new DomainError('A topic needs a name.');
  if (trimmed.length > MAX_NAME_LENGTH) throw new DomainError(`A topic name can be at most ${MAX_NAME_LENGTH} characters.`);
  return trimmed;
}

/** A topic studied on `studied`, due one day later. The study date can't be in the future. */
export function createTopic(id: TopicId, name: string, studied: LocalDate, today: LocalDate): Topic {
  if (studied > today) throw new DomainError('The study date cannot be in the future.');
  return {
    id, name: cleanName(name), last: studied, stage: 0, due: dueFor(0, studied),
    history: [{ date: studied, result: 'studied' }],
  };
}

/**
 * True when a review on `today` comes before the topic is due and before its
 * current step's wait is over. A step the user postponed by hand is not early
 * once its own wait has passed. After the fixed steps, any day before the due
 * date is early.
 */
export function isEarlyReview(topic: Topic, today: LocalDate): boolean {
  if (topic.due === null || today >= topic.due) return false;
  const stepEnds = dueFor(topic.stage, topic.last);
  return stepEnds === null || today < stepEnds;
}

/**
 * The user reviewed the topic on `today`. Every wait counts from today.
 * good: next fixed step, or the same step again if the review was early
 * (remembering after 2 days doesn't show it would last a week).
 * hard: the same step again. forgot: back to 1 day.
 * After the fixed steps, good and hard leave `due` null so the user picks.
 * What the user wrote is kept with the review.
 */
export function reviewTopic(topic: Topic, rating: Rating, today: LocalDate, text: ReviewText = {}): Topic {
  const recall = cleanText(text.recall, 'What you write', MAX_RECALL_LENGTH);
  const note = cleanNote(text.note);
  let stage: Stage;
  if (rating === 'forgot') stage = 0;
  else if (rating === 'hard' || isEarlyReview(topic, today)) stage = topic.stage;
  else stage = Math.min(topic.stage + 1, LAST_STAGE) as Stage;
  return withHistory(
    { ...topic, last: today, stage, due: dueFor(stage, today) },
    { date: today, result: rating, ...(recall ? { recall } : {}), ...(note ? { note } : {}) },
  );
}

/** Why a review on an earlier day can't be logged. */
export type LogProblem = 'done-since' | 'needs-date';

/** A review can't be logged before the topic's latest study or review, or while the user has to pick its next date. */
export function logProblem(topic: Topic, day: LocalDate): LogProblem | null {
  if (day < topic.last) return 'done-since';
  return topic.due === null ? 'needs-date' : null;
}

/**
 * Record a review done on `day`, today or earlier. The same rules as a review
 * made on that day, so the next date counts from it and may have passed
 * already. There is no recall text: that only works at the time.
 */
export function logReview(topic: Topic, rating: Rating, day: LocalDate, today: LocalDate, note?: string): Topic {
  if (day > today) throw new DomainError('The review day cannot be in the future.');
  const problem = logProblem(topic, day);
  if (problem === 'done-since') throw new DomainError('This topic was studied or reviewed after that day.');
  if (problem === 'needs-date') throw new DomainError('Pick the next date of this topic first.');
  return reviewTopic(topic, rating, day, note === undefined ? {} : { note });
}

function cleanText(text: string | undefined, what: string, max: number): string {
  const trimmed = text?.trim() ?? '';
  if (trimmed.length > max) throw new DomainError(`${what} can be at most ${max} characters. It has ${trimmed.length} now.`);
  return trimmed;
}

const cleanNote = (note: string | undefined) => cleanText(note, 'The note', MAX_REVIEW_NOTE_LENGTH);

const isReview = (entry: HistoryEntry) => entry.result !== 'studied';

/** What to work on, from the latest review. An older review's note no longer applies. */
export function currentNote(topic: Topic): string | null {
  return topic.history?.filter(isReview).at(-1)?.note ?? null;
}

/** Set or clear the note on the review at `index` in the history. */
export function setReviewNote(topic: Topic, index: number, note: string): Topic {
  const history = topic.history ?? [];
  const entry = history[index];
  if (!entry || !isReview(entry)) throw new DomainError('There is no review there to add a note to.');
  const { note: _old, ...rest } = entry;
  const cleaned = cleanNote(note);
  return { ...topic, history: history.map((e, i) => (i !== index ? e : cleaned ? { ...rest, note: cleaned } : rest)) };
}

/** The newest review with something written in it, if any. */
export function lastRecall(topic: Topic): { readonly date: LocalDate; readonly text: string } | null {
  const entry = topic.history?.filter((e) => e.recall).at(-1);
  return entry?.recall ? { date: entry.date, text: entry.recall } : null;
}

/** Remove what was written in the review at `index` in the history. The review and the schedule stay. */
export function removeRecall(topic: Topic, index: number): Topic {
  const history = topic.history ?? [];
  if (!history[index]?.recall) throw new DomainError('That review has no text to delete.');
  return {
    ...topic,
    history: history.map((entry, i) => {
      if (i !== index) return entry;
      const { recall: _old, ...rest } = entry;
      return rest;
    }),
  };
}

/**
 * Set the next date by hand. Picking a date (when none is set) must be after
 * today; changing an existing date may be today, which makes it due now.
 */
export function setNextDate(topic: Topic, date: LocalDate, today: LocalDate): Topic {
  const earliestOk = topic.due === null ? date > today : date >= today;
  if (!earliestOk) {
    throw new DomainError(topic.due === null ? 'Pick a date after today.' : 'The next date cannot be in the past.');
  }
  return { ...topic, due: date };
}

/** Start over at the 1-day step, from today. */
export function restartTopic(topic: Topic, today: LocalDate): Topic {
  return withHistory({ ...topic, last: today, stage: 0, due: dueFor(0, today) }, { date: today, result: 'studied' });
}

export function renameTopic(topic: Topic, name: string): Topic {
  return { ...topic, name: cleanName(name) };
}

/** Set or clear notes. Empty notes are left out of the topic. */
export function setNotes(topic: Topic, notes: string): Topic {
  const trimmed = notes.trim();
  if (trimmed.length > MAX_NOTES_LENGTH) throw new DomainError(`Notes can be at most ${MAX_NOTES_LENGTH} characters.`);
  const { notes: _old, ...rest } = topic;
  return trimmed ? { ...rest, notes: trimmed } : rest;
}

export function sectionOf(topic: Topic, today: LocalDate): Section {
  if (topic.due === null) return 'pick';
  return topic.due <= today ? 'due' : 'later';
}

/** The topics in `incoming` that `current` doesn't have. The same id means the same topic. */
export function topicsNotIn(current: readonly Topic[], incoming: readonly Topic[]): Topic[] {
  const ids = new Set(current.map((t) => t.id));
  return incoming.filter((t) => !ids.has(t.id));
}

/** Check data read from storage. Returns the topics, or throws with the first problem found. */
export function validateTopics(data: unknown): Topic[] {
  if (!Array.isArray(data)) throw new DomainError('The file does not contain a list of topics.');
  const ids = new Set<string>();
  data.forEach((t: unknown, i) => {
    const where = `Topic ${i + 1}`;
    if (!t || typeof t !== 'object') throw new DomainError(`${where} is not an object.`);
    const r = t as Record<string, unknown>;
    if (typeof r.id !== 'string' || !r.id) throw new DomainError(`${where} has no id.`);
    if (ids.has(r.id)) throw new DomainError(`${where} repeats the id "${r.id}".`);
    ids.add(r.id);
    if (typeof r.name !== 'string') throw new DomainError(`${where} has no name.`);
    if (!isLocalDate(r.last)) throw new DomainError(`${where} has an invalid "last" date.`);
    if (!isStage(r.stage)) throw new DomainError(`${where} has an invalid stage.`);
    if (r.due !== null && !isLocalDate(r.due)) throw new DomainError(`${where} has an invalid "due" date.`);
    if (r.notes !== undefined && typeof r.notes !== 'string') throw new DomainError(`${where} has invalid notes.`);
    if (r.history !== undefined && !(Array.isArray(r.history) && r.history.every(isHistoryEntry))) {
      throw new DomainError(`${where} has an invalid history.`);
    }
  });
  return data as Topic[];
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const e = value as Record<string, unknown>;
  return isLocalDate(e.date) && typeof e.result === 'string' && HISTORY_RESULTS.includes(e.result)
    && (e.recall === undefined || typeof e.recall === 'string')
    && (e.note === undefined || typeof e.note === 'string');
}
