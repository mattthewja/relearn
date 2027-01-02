import { describe, expect, test } from 'vitest';
import { parseLocalDate as d } from '../../src/domain/localDate';
import {
  assignSubject, colorFinder, inSubject, MAX_SUBJECT_LENGTH, SUBJECT_COLORS, subjectFor, subjectsOf, usableFilter, type SubjectColor,
} from '../../src/domain/subject';
import { validateTopics, type Topic } from '../../src/domain/topic';

const topic = (id: string, subject?: string, subjectColor?: string): Topic => ({
  id, name: id, last: d('2027-01-19'), stage: 0, due: d('2027-01-20'),
  ...(subject === undefined ? {} : { subject }), ...(subjectColor === undefined ? {} : { subjectColor }),
});
const ids = (topics: readonly Topic[], filter: Parameters<typeof inSubject>[1]) => topics.filter((t) => inSubject(t, filter)).map((t) => t.id);
const names = (topics: readonly Topic[]) => subjectsOf(topics).map((s) => s.name);
/** The topic with `id` after giving it a subject. */
const assigned = (topics: readonly Topic[], id: string, text: string, color?: SubjectColor) =>
  assignSubject(topics, topics.find((t) => t.id === id)!, text, color).find((t) => t.id === id)!;

describe('subjects', () => {
  const topics = [topic('a', 'History'), topic('b', 'biology'), topic('c', ' Biology '), topic('d'), topic('e', '  ')];

  test('names that differ only in capitals or outer spaces are one subject', () => {
    expect(names(topics)).toEqual(['biology', 'History']);
    expect(ids(topics, { name: 'BIOLOGY' })).toEqual(['b', 'c']);
    expect(ids(topics, { name: 'Bio' })).toEqual([]);
  });

  test('the same accented letters match however they are stored', () => {
    expect(subjectsOf([topic('a', 'Français'), topic('b', 'Franc\u0327ais')])).toHaveLength(1);
  });

  test('without a subject, and everything', () => {
    expect(ids(topics, { name: null })).toEqual(['d', 'e']);
    expect(ids(topics, null)).toHaveLength(5);
  });

  test('a subject in use keeps its spelling; otherwise it is kept as typed', () => {
    expect(assigned(topics, 'd', ' HISTORY ').subject).toBe('History');
    expect(assigned(topics, 'd', ' Art ').subject).toBe('Art');
    // The only topic in a subject can change how it is written.
    expect(assigned(topics, 'a', 'HISTORY').subject).toBe('HISTORY');
  });

  test('an empty one is left out, and a long one refused', () => {
    expect(assigned([topic('a', 'Art', 'red')], 'a', '  ')).toEqual(topic('a'));
    expect(assigned(topics, 'd', 'x'.repeat(MAX_SUBJECT_LENGTH)).subject).toHaveLength(MAX_SUBJECT_LENGTH);
    expect(() => assigned(topics, 'd', 'x'.repeat(MAX_SUBJECT_LENGTH + 1))).toThrow('at most 60');
  });

  test('a filter nothing matches any more becomes everything', () => {
    expect(usableFilter(topics, { name: 'history' })).toEqual({ name: 'History' });
    expect(usableFilter(topics, { name: 'Art' })).toBeNull();
    expect(usableFilter(topics, { name: null })).toEqual({ name: null });
    expect(usableFilter([topic('a', 'Art')], { name: null })).toBeNull();
    expect(usableFilter([topic('a')], { name: null })).toBeNull(); // no subjects at all
  });

  test('saved topics load with or without one', () => {
    expect(validateTopics([topic('a'), topic('b', 'Art')]).map((t) => t.subject)).toEqual([undefined, 'Art']);
    expect(() => validateTopics([{ ...topic('a'), subject: 3 }])).toThrow('invalid subject');
    expect(() => validateTopics([{ ...topic('a'), archived: 'yes' }])).toThrow('invalid "archived"');
  });
});

describe('subject colors', () => {
  test('each new subject gets the next free color, and they only repeat once all are used', () => {
    let topics: Topic[] = [...Array(10).keys()].map((i) => topic(`t${i}`));
    for (const { id } of topics) topics = assignSubject(topics, topics.find((t) => t.id === id)!, `Subject ${id}`);
    expect(topics.map((t) => t.subjectColor)).toEqual([...SUBJECT_COLORS, 'blue', 'orange']);
  });

  test('joining a subject takes its color; leaving the last one frees it', () => {
    const topics = [topic('a', 'Art', 'blue'), topic('b', 'History', 'red'), topic('c')];
    expect(assigned(topics, 'c', 'history').subjectColor).toBe('red');
    expect(assigned(topics, 'a', 'Music').subjectColor).toBe('blue');
    expect(assigned(topics, 'a', 'ART')).toMatchObject({ subject: 'ART', subjectColor: 'blue' });
    expect(subjectFor(topics[2]!, 'Music', topics)).toEqual({ name: 'Music', color: 'orange' });
    expect(subjectFor(topics[2]!, ' ', topics)).toBeNull();
  });

  test('a new color applies to every topic in the subject, and no other', () => {
    const topics = [topic('a', 'Art', 'blue'), topic('b', 'art', 'blue'), topic('c', 'History', 'red'), topic('d')];
    expect(assignSubject(topics, topics[0]!, 'Art', 'teal').map((t) => t.subjectColor)).toEqual(['teal', 'teal', 'red', undefined]);
    expect(assignSubject(topics, topics[3]!, 'History', 'pink').map((t) => t.subjectColor)).toEqual(['blue', 'blue', 'pink', 'pink']);
  });

  test('once all colors are used, a new subject takes one only archived subjects have', () => {
    const topics = SUBJECT_COLORS.map((color, i) => ({ ...topic(`t${i}`, `Subject ${i}`, color), ...(i === 4 ? { archived: true } : {}) }));
    expect(subjectFor(topic('new'), 'Art', topics)?.color).toBe(SUBJECT_COLORS[4]);
  });

  test('a missing or unknown saved color gets a free one, and the first topic decides', () => {
    const topics = [topic('a', 'Art', 'gold'), topic('b', 'History', 'blue'), topic('c', 'history', 'red'), topic('d')];
    expect(validateTopics(topics)).toHaveLength(4);
    expect(subjectsOf(topics)).toEqual([{ name: 'Art', color: 'orange' }, { name: 'History', color: 'blue' }]);
    expect(topics.map(colorFinder(topics))).toEqual(['orange', 'blue', 'blue', null]);
  });
});
