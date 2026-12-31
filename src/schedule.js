// What happens to a topic when the user acts on it. Pure functions: they
// return a new topic and never change the one passed in.
import { dueFor, parse, LAST_STAGE } from './dates.js';

/** A new topic studied on `studied`, due one day later. */
export function newTopic(id, name, studied) {
  return { id, name, last: studied, stage: 0, due: dueFor(0, studied) };
}

/** How a review went. */
export const RATINGS = ['forgot', 'hard', 'good'];

/**
 * The user reviewed the topic on `today`. Every wait counts from today.
 * - good:   move to the next fixed step.
 * - hard:   repeat the same step.
 * - forgot: start over at the 1-day step.
 * Once the fixed steps are done, `due` is null and the user picks the date
 * (unless they forgot, which starts over).
 */
export function review(topic, today, rating = 'good') {
  if (!RATINGS.includes(rating)) throw new Error(`Unknown rating: ${rating}`);
  let stage;
  if (rating === 'forgot') stage = 0;
  else if (rating === 'hard') stage = topic.stage;
  else stage = Math.min(topic.stage + 1, LAST_STAGE);
  return { ...topic, last: today, stage, due: dueFor(stage, today) };
}

export function setNotes(topic, notes) {
  const { notes: _old, ...rest } = topic;
  return notes ? { ...rest, notes } : rest;
}

/** Set the next date by hand (picking it, or changing it). */
export function setDue(topic, date) {
  return { ...topic, due: date };
}

/** Start the topic over at the 1-day step, from today. */
export function restart(topic, today) {
  return { ...topic, last: today, stage: 0, due: dueFor(0, today) };
}

export function rename(topic, name) {
  return { ...topic, name };
}

/** Which list a topic belongs in: 'due', 'pick' or 'later'. */
export function sectionOf(topic, today) {
  if (topic.due === null) return 'pick';
  return topic.due <= today ? 'due' : 'later';
}

export function dueCount(topics, today) {
  return topics.filter((t) => sectionOf(t, today) === 'due').length;
}

function isDate(value) {
  if (typeof value !== 'string') return false;
  try {
    parse(value);
    return true;
  } catch {
    return false;
  }
}

/** Return a description of the first problem in a topics list, or null. */
export function problemWith(topics) {
  if (!Array.isArray(topics)) return 'The file does not contain a list of topics.';
  const ids = new Set();
  for (const [i, t] of topics.entries()) {
    const where = `Topic ${i + 1}`;
    if (!t || typeof t !== 'object') return `${where} is not an object.`;
    if (typeof t.id !== 'string' || !t.id) return `${where} has no id.`;
    if (ids.has(t.id)) return `${where} repeats the id "${t.id}".`;
    ids.add(t.id);
    if (typeof t.name !== 'string') return `${where} has no name.`;
    if (!isDate(t.last)) return `${where} has an invalid "last" date.`;
    if (!Number.isInteger(t.stage) || t.stage < 0 || t.stage > LAST_STAGE) {
      return `${where} has an invalid stage.`;
    }
    if (t.due !== null && !isDate(t.due)) return `${where} has an invalid "due" date.`;
    if (t.notes !== undefined && typeof t.notes !== 'string') return `${where} has invalid notes.`;
  }
  return null;
}
