import { describe, expect, test } from 'vitest';
import { DomainError } from '../../src/domain/errors';
import { parseLocalDate as d } from '../../src/domain/localDate';
import { dueFor, LAST_STAGE } from '../../src/domain/schedule';
import {
  createTopic, renameTopic, restartTopic, reviewTopic, sectionOf, setNextDate, setNotes, validateTopics, type Topic,
} from '../../src/domain/topic';

const topic = (over: Partial<Topic> = {}): Topic => ({
  id: 'a', name: 'A', last: d('2027-01-10'), stage: 1, due: d('2027-01-13'), ...over,
});

describe('schedule', () => {
  test('walks 1 day, 3 days, 1 week, 1 month, then asks', () => {
    expect(dueFor(0, d('2027-01-16'))).toBe('2027-01-17');
    expect(dueFor(1, d('2027-01-16'))).toBe('2027-01-19');
    expect(dueFor(2, d('2027-01-16'))).toBe('2027-01-23');
    expect(dueFor(3, d('2027-01-16'))).toBe('2027-02-16');
    expect(LAST_STAGE).toBe(4);
    expect(dueFor(4, d('2027-01-16'))).toBeNull();
  });
});

describe('createTopic', () => {
  test('is due one day after it was studied, with a trimmed name', () => {
    expect(createTopic('t1', '  Cell respiration ', d('2027-01-16'), d('2027-01-20'))).toEqual({
      id: 't1', name: 'Cell respiration', last: '2027-01-16', stage: 0, due: '2027-01-17',
      history: [{ date: '2027-01-16', result: 'studied' }],
    });
  });

  test('refuses an empty name or a future study date', () => {
    expect(() => createTopic('t1', '   ', d('2027-01-16'), d('2027-01-16'))).toThrow(DomainError);
    expect(() => createTopic('t1', 'A', d('2027-01-17'), d('2027-01-16'))).toThrow(DomainError);
  });
});

describe('reviewTopic', () => {
  test('good walks the steps from the review day', () => {
    let t = createTopic('t1', 'A', d('2027-01-16'), d('2027-01-16'));
    t = reviewTopic(t, 'good', d('2027-01-17'));
    expect([t.stage, t.last, t.due]).toEqual([1, '2027-01-17', '2027-01-20']);
    t = reviewTopic(t, 'good', d('2027-01-25')); // 5 days late
    expect([t.stage, t.due]).toEqual([2, '2027-02-01']);
    t = reviewTopic(t, 'good', d('2027-01-31'));
    expect([t.stage, t.due]).toEqual([3, '2027-02-28']);
    t = reviewTopic(t, 'good', d('2027-02-28'));
    expect([t.stage, t.due]).toEqual([4, null]);
  });

  test('hard repeats the same step', () => {
    const t = reviewTopic(topic(), 'hard', d('2027-01-15'));
    expect([t.stage, t.last, t.due]).toEqual([1, '2027-01-15', '2027-01-18']);
  });

  test('forgot starts over, even after the fixed steps', () => {
    expect(reviewTopic(topic({ stage: 2 }), 'forgot', d('2027-01-17')).due).toBe('2027-01-18');
    expect(reviewTopic(topic({ stage: 4, due: d('2027-05-01') }), 'forgot', d('2027-05-01')).due).toBe('2027-05-02');
  });

  test('after the fixed steps, good and hard ask for a date', () => {
    const t = topic({ stage: 4, due: d('2027-05-01') });
    expect(reviewTopic(t, 'good', d('2027-05-01')).due).toBeNull();
    expect(reviewTopic(t, 'hard', d('2027-05-01')).due).toBeNull();
  });

  test('never changes the original', () => {
    const t = topic();
    const copy = { ...t };
    reviewTopic(t, 'good', d('2027-01-13'));
    restartTopic(t, d('2027-01-13'));
    renameTopic(t, 'B');
    setNotes(t, 'x');
    expect(t).toEqual(copy);
  });
});

describe('setNextDate', () => {
  test('a picked date must be after today', () => {
    const t = topic({ stage: 4, due: null });
    expect(() => setNextDate(t, d('2027-02-01'), d('2027-02-01'))).toThrow(DomainError);
    expect(setNextDate(t, d('2027-02-02'), d('2027-02-01')).due).toBe('2027-02-02');
  });

  test('a changed date can be today but not earlier', () => {
    expect(setNextDate(topic(), d('2027-01-12'), d('2027-01-12')).due).toBe('2027-01-12');
    expect(() => setNextDate(topic(), d('2027-01-11'), d('2027-01-12'))).toThrow(DomainError);
  });
});

test('restart goes back to the 1-day step from today', () => {
  const t = restartTopic(topic({ stage: 3 }), d('2027-01-20'));
  expect([t.stage, t.last, t.due]).toEqual([0, '2027-01-20', '2027-01-21']);
});

test('setNotes trims, and empty notes are removed', () => {
  const t = setNotes(topic(), '  Ch. 4  ');
  expect(t.notes).toBe('Ch. 4');
  expect('notes' in setNotes(t, '  ')).toBe(false);
});

test('sections', () => {
  const today = d('2027-01-20');
  expect(sectionOf(topic({ due: d('2027-01-13') }), today)).toBe('due');
  expect(sectionOf(topic({ due: today }), today)).toBe('due');
  expect(sectionOf(topic({ due: null }), today)).toBe('pick');
  expect(sectionOf(topic({ due: d('2027-01-22') }), today)).toBe('later');
});

describe('history', () => {
  test('records studying, each review with its rating, and restarts', () => {
    let t = createTopic('t1', 'A', d('2027-01-16'), d('2027-01-16'));
    t = reviewTopic(t, 'good', d('2027-01-17'));
    t = reviewTopic(t, 'hard', d('2027-01-20'));
    t = reviewTopic(t, 'forgot', d('2027-01-23'));
    t = restartTopic(t, d('2027-01-24'));
    expect(t.history).toEqual([
      { date: '2027-01-16', result: 'studied' },
      { date: '2027-01-17', result: 'good' },
      { date: '2027-01-20', result: 'hard' },
      { date: '2027-01-23', result: 'forgot' },
      { date: '2027-01-24', result: 'studied' },
    ]);
  });

  test('starts from the first review for topics saved before history was kept', () => {
    const t = reviewTopic(topic(), 'good', d('2027-01-13'));
    expect(t.history).toEqual([{ date: '2027-01-13', result: 'good' }]);
  });

  test('renaming, notes and changing the date add nothing', () => {
    const t = setNextDate(setNotes(renameTopic(topic(), 'B'), 'x'), d('2027-01-20'), d('2027-01-12'));
    expect(t.history).toBeUndefined();
  });
});

describe('validateTopics', () => {
  test('accepts good data, including files from version 0.1', () => {
    expect(validateTopics([])).toEqual([]);
    expect(validateTopics([{ id: 't1', name: 'A', last: '2027-01-16', stage: 0, due: '2027-01-17' }])).toHaveLength(1);
    expect(validateTopics([{ ...topic(), history: [{ date: '2027-01-10', result: 'hard' }] }])).toHaveLength(1);
  });

  test('names the first problem', () => {
    expect(() => validateTopics({})).toThrow(/list/);
    expect(() => validateTopics([{ ...topic(), last: '2027-1-16' }])).toThrow(/last/);
    expect(() => validateTopics([{ ...topic(), stage: 5 }])).toThrow(/stage/);
    expect(() => validateTopics([{ ...topic(), notes: 5 }])).toThrow(/notes/);
    expect(() => validateTopics([topic(), topic()])).toThrow(/repeats/);
    expect(() => validateTopics([{ ...topic(), history: [{ date: '2027-01-10', result: 'okay' }] }])).toThrow(/history/);
    expect(() => validateTopics([{ ...topic(), history: {} }])).toThrow(/history/);
  });
});
