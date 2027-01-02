// A topic's subject, such as a course, and its color. Names that differ only
// in capital letters or outer spaces are the same subject. Subjects only
// change what is shown: scheduling and reminders cover every topic.
import { DomainError } from './errors';
import type { Topic } from './topic';

export const MAX_SUBJECT_LENGTH = 60;

/** In the order new subjects get them. The stylesheet has a light and a dark version of each. */
export const SUBJECT_COLORS = ['blue', 'orange', 'green', 'purple', 'teal', 'red', 'pink', 'brown'] as const;
export type SubjectColor = (typeof SUBJECT_COLORS)[number];

export interface Subject {
  readonly name: string;
  readonly color: SubjectColor;
}

/** Which topics to show. null: all of them. `name` null: those without a subject. */
export type SubjectFilter = { readonly name: string | null } | null;

/** The topic's subject, or null if it has none. */
export function subjectOf(topic: Topic): string | null {
  return topic.subject?.trim() || null;
}

/** The same for every way of writing one subject; null for none. */
const keyOf = (subject: string | null) => subject && subject.trim().normalize('NFC').toLowerCase();

const isColor = (color: string | undefined): color is SubjectColor => SUBJECT_COLORS.includes(color as SubjectColor);

/**
 * The first color used least, so colors only repeat once all are taken.
 * `shown`: those of subjects not archived, which matter most.
 */
function nextColor(used: readonly SubjectColor[], shown: readonly SubjectColor[] = []): SubjectColor {
  const count = (colors: readonly SubjectColor[], color: SubjectColor) => colors.filter((c) => c === color).length;
  const uses = (color: SubjectColor) => count(shown, color) * 1000 + count(used, color);
  return SUBJECT_COLORS.reduce((best, color) => (uses(color) < uses(best) ? color : best));
}

/** Every subject in use, once, by name. If topics disagree on its spelling or color, the first one counts. */
export function subjectsOf(topics: readonly Topic[]): Subject[] {
  const names = new Map<string, string>();
  const colors = new Map<string, SubjectColor>();
  for (const topic of topics) {
    const subject = subjectOf(topic);
    const key = keyOf(subject);
    if (!subject || !key) continue;
    if (!names.has(key)) names.set(key, subject);
    if (!colors.has(key) && isColor(topic.subjectColor)) colors.set(key, topic.subjectColor);
  }
  const sorted = [...names].sort(([, a], [, b]) => a.localeCompare(b));
  // Only files not written by Relearn have subjects without a color it knows.
  for (const [key] of sorted) if (!colors.has(key)) colors.set(key, nextColor([...colors.values()]));
  return sorted.map(([key, name]) => ({ name, color: colors.get(key)! }));
}

/** The subjects with a topic that isn't archived. */
export function activeSubjects(topics: readonly Topic[]): Subject[] {
  return subjectsOf(topics).filter(({ name }) => topics.some((t) => !t.archived && inSubject(t, { name })));
}

/** Finds the color of a topic's subject; null for topics without one. */
export function colorFinder(topics: readonly Topic[]): (topic: Topic) => SubjectColor | null {
  const byKey = new Map(subjectsOf(topics).map(({ name, color }) => [keyOf(name), color]));
  return (topic) => byKey.get(keyOf(subjectOf(topic))) ?? null;
}

/** The subject a topic would get from `text`: one already in use as it is, or a new one with a free color. */
export function subjectFor(topic: Topic, text: string, topics: readonly Topic[]): Subject | null {
  const name = text.trim();
  if (!name) return null;
  const rest = topics.filter((t) => t.id !== topic.id);
  const others = subjectsOf(rest);
  const used = others.find((s) => keyOf(s.name) === keyOf(name));
  if (used) return used;
  // The only topic in a subject can change how it is written, and keeps the color.
  const own = subjectsOf(topics).find((s) => keyOf(s.name) === keyOf(name));
  return { name, color: own?.color ?? nextColor(others.map((s) => s.color), activeSubjects(rest).map((s) => s.color)) };
}

/**
 * Set or clear a topic's subject, and return all the topics. Empty is left
 * out of the topic. A color given here applies to every topic in the subject.
 */
export function assignSubject(topics: readonly Topic[], topic: Topic, text: string, color?: SubjectColor): Topic[] {
  if (text.trim().length > MAX_SUBJECT_LENGTH) throw new DomainError(`A subject can be at most ${MAX_SUBJECT_LENGTH} characters.`);
  const { subject: _name, subjectColor: _color, ...rest } = topic;
  const subject = subjectFor(topic, text, topics);
  const updated: Topic = subject ? { ...rest, subject: subject.name, subjectColor: color ?? subject.color } : rest;
  const all = topics.map((t) => (t.id === topic.id ? updated : t));
  if (!subject || !color) return all;
  return all.map((t) => (inSubject(t, { name: subject.name }) ? { ...t, subjectColor: color } : t));
}

export function inSubject(topic: Topic, filter: SubjectFilter): boolean {
  return filter === null || keyOf(subjectOf(topic)) === keyOf(filter.name);
}

/** The filter to use for these topics: everything, if only archived topics or none are left in it, or no subject is in use. */
export function usableFilter(topics: readonly Topic[], filter: SubjectFilter): SubjectFilter {
  if (filter === null) return null;
  const subjects = activeSubjects(topics);
  if (filter.name === null) return subjects.length > 0 && topics.some((t) => !t.archived && subjectOf(t) === null) ? filter : null;
  const found = subjects.find((s) => keyOf(s.name) === keyOf(filter.name));
  return found ? { name: found.name } : null;
}
