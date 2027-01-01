import { describe, expect, test } from 'vitest';
import { DomainError } from '../../src/domain/errors';
import { parseLocalDate as d } from '../../src/domain/localDate';
import { dateAfter, dueFor, LAST_STAGE, type Wait, type WaitUnit } from '../../src/domain/schedule';
import {
  canLogReview, createTopic, currentNote, isEarlyReview, lastRecall, logReview, removeRecall, renameTopic, restartTopic, reviewTopic, sectionOf, setNextDate, setNotes, setReviewNote, suggestedWait,
  validateTopics, type Topic,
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

describe('dateAfter', () => {
  const after = (day: string, count: number, unit: WaitUnit) => dateAfter(d(day), { count, unit });

  test('counts days, weeks, months and years, ending on the last day of a shorter month', () => {
    expect(after('2027-01-31', 1, 'days')).toBe('2027-02-01');
    expect(after('2027-01-31', 2, 'weeks')).toBe('2027-02-14');
    expect(after('2027-01-31', 1, 'months')).toBe('2027-02-28');
    expect(after('2028-02-29', 1, 'years')).toBe('2029-02-28');
  });

  test('takes 1 day to 10 years', () => {
    expect(after('2027-01-15', 10, 'years')).toBe('2037-01-15');
    expect(after('2027-01-15', 120, 'months')).toBe('2037-01-15');
    for (const [count, unit] of [[0, 'days'], [-1, 'weeks'], [1.5, 'months'], [NaN, 'days'], [11, 'years'], [4000, 'days'], [1e9, 'years']] as const) {
      expect(() => after('2027-01-15', count, unit)).toThrow(DomainError);
    }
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
    let t = createTopic('t1', 'A', d('2027-01-15'), d('2027-01-15'));
    t = reviewTopic(t, 'good', d('2027-01-16'));
    expect([t.stage, t.last, t.due]).toEqual([1, '2027-01-16', '2027-01-19']);
    t = reviewTopic(t, 'good', d('2027-01-24')); // 5 days late
    expect([t.stage, t.due]).toEqual([2, '2027-01-31']);
    t = reviewTopic(t, 'good', d('2027-01-31'));
    expect([t.stage, t.due]).toEqual([3, '2027-02-28']);
    t = reviewTopic(t, 'good', d('2027-02-28'), {}, { count: 6, unit: 'weeks' });
    expect([t.stage, t.due]).toEqual([4, '2027-04-11']);
  });

  test('hard repeats the same step', () => {
    const t = reviewTopic(topic(), 'hard', d('2027-01-15'));
    expect([t.stage, t.last, t.due]).toEqual([1, '2027-01-15', '2027-01-18']);
  });

  test('forgot starts over, even after the fixed steps', () => {
    expect(reviewTopic(topic({ stage: 2 }), 'forgot', d('2027-01-17')).due).toBe('2027-01-18');
    expect(reviewTopic(topic({ stage: 4, due: d('2027-05-01') }), 'forgot', d('2027-05-01')).due).toBe('2027-05-02');
  });

  test('after the fixed steps, good and hard need a wait', () => {
    const t = topic({ stage: 4, due: d('2027-05-01') });
    for (const rating of ['good', 'hard'] as const) {
      expect(() => reviewTopic(t, rating, d('2027-05-01'))).toThrow(/Choose when/);
      expect(reviewTopic(t, rating, d('2027-05-01'), {}, { count: 3, unit: 'months' })).toMatchObject({ stage: 4, due: '2027-08-01' });
    }
    // The good that finishes the steps needs one too, but not an early one: that repeats the month.
    const last = topic({ stage: 3, due: d('2027-02-10') });
    expect(() => reviewTopic(last, 'good', d('2027-02-10'))).toThrow(/Choose when/);
    expect(reviewTopic(last, 'good', d('2027-02-09'))).toMatchObject({ stage: 3, due: '2027-03-09' });
  });

  test('a fixed step ignores a wait', () => {
    expect(reviewTopic(topic(), 'good', d('2027-01-13'), {}, { count: 1, unit: 'years' }).due).toBe('2027-01-20');
  });

  test('early: good and hard repeat the step from the review day', () => {
    const t = topic({ stage: 2, due: d('2027-01-17') });
    for (const rating of ['good', 'hard'] as const) {
      const r = reviewTopic(t, rating, d('2027-01-12'));
      expect([r.stage, r.last, r.due]).toEqual([2, '2027-01-12', '2027-01-19']);
      expect(r.history).toEqual([{ date: '2027-01-12', result: rating }]);
    }
  });

  test('early: forgot starts over', () => {
    const r = reviewTopic(topic({ stage: 2, due: d('2027-01-17') }), 'forgot', d('2027-01-12'));
    expect([r.stage, r.due]).toEqual([0, '2027-01-13']);
  });

  test('early after the fixed steps: good and hard need a wait, forgot starts over', () => {
    const t = topic({ stage: 4, due: d('2027-05-01') });
    expect(isEarlyReview(t, d('2027-03-01'))).toBe(true);
    for (const rating of ['good', 'hard'] as const) {
      const r = reviewTopic(t, rating, d('2027-03-01'), {}, { count: 1, unit: 'months' });
      expect([r.stage, r.due]).toEqual([4, '2027-04-01']);
    }
    const r = reviewTopic(t, 'forgot', d('2027-03-01'));
    expect([r.stage, r.due]).toEqual([0, '2027-03-02']);
  });

  test('a review is early until the due date or the end of the step, whichever is first', () => {
    expect(isEarlyReview(topic(), d('2027-01-12'))).toBe(true);
    expect(isEarlyReview(topic(), d('2027-01-13'))).toBe(false);
    // Brought forward by hand: due is due.
    expect(isEarlyReview(topic({ due: d('2027-01-11') }), d('2027-01-11'))).toBe(false);
    // Postponed by hand: once the 3 days have passed, good moves on.
    const postponed = topic({ due: d('2027-02-10') });
    expect(isEarlyReview(postponed, d('2027-01-12'))).toBe(true);
    expect(reviewTopic(postponed, 'good', d('2027-01-20'))).toMatchObject({ stage: 2, due: '2027-01-27' });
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

describe('logReview', () => {
  const today = d('2027-01-20');

  test('counts from the day of the review, whenever it is recorded', () => {
    // Studied Sunday, due Monday; reviewed Monday: due Thursday.
    const studied = createTopic('t1', 'A', d('2027-01-10'), d('2027-01-10'));
    for (const recorded of ['2027-01-11', '2027-01-13', '2027-03-01']) {
      const t = logReview(studied, 'good', d('2027-01-11'), d(recorded));
      expect([t.stage, t.last, t.due]).toEqual([1, '2027-01-11', '2027-01-14']);
    }
  });

  test('an early one repeats the step, and the next date can have passed', () => {
    const t = logReview(topic(), 'good', d('2027-01-12'), today);
    expect([t.stage, t.due, sectionOf(t, today)]).toEqual([1, '2027-01-15', 'due']);
  });

  test('keeps the note, as the latest review', () => {
    const t = logReview(topic(), 'hard', d('2027-01-13'), today, ' ATP ');
    expect(t.history).toEqual([{ date: '2027-01-13', result: 'hard', note: 'ATP' }]);
    expect(currentNote(t)).toBe('ATP');
  });

  test('is allowed on the day of the latest study or review, and today, but not before or later', () => {
    expect(logReview(topic(), 'hard', d('2027-01-10'), today).last).toBe('2027-01-10');
    expect(logReview(topic(), 'hard', today, today).last).toBe(today);
    expect(canLogReview(topic(), d('2027-01-09'))).toBe(false);
    expect(() => logReview(topic(), 'good', d('2027-01-09'), today)).toThrow(/after that day/);
    expect(() => logReview(topic(), 'good', d('2027-01-21'), today)).toThrow(/future/);
  });
});

describe('suggestedWait', () => {
  const reviewed = (last: string, day: string, rating: 'good' | 'hard', stage: 3 | 4 = 4) =>
    suggestedWait(topic({ stage, last: d(last), due: d(day) }), rating, d(day))?.count;

  test('doubles with each Good on time: 2, 4, 8, then 12 months', () => {
    let t = topic({ stage: 3, last: d('2027-01-31'), due: d('2027-02-28') });
    const waits: Wait[] = [];
    for (let i = 0; i < 5; i++) {
      const wait = suggestedWait(t, 'good', t.due)!;
      waits.push(wait);
      t = reviewTopic(t, 'good', t.due, {}, wait);
    }
    expect(waits.map((w) => w.count)).toEqual([2, 4, 8, 12, 12]);
    expect(new Set(waits.map((w) => w.unit))).toEqual(new Set(['months']));
  });

  test('is the same time again after Hard', () => {
    expect(reviewed('2027-01-15', '2027-03-15', 'hard')).toBe(2);
    expect(reviewed('2027-01-15', '2027-09-15', 'hard')).toBe(8);
  });

  test('a late review counts the time that really passed, and it stays between 1 month and 1 year', () => {
    expect(reviewed('2027-01-15', '2027-03-01', 'good', 3)).toBe(3);
    expect(reviewed('2027-02-15', '2027-02-15', 'good')).toBe(1);
    expect(reviewed('2024-02-15', '2027-02-15', 'hard')).toBe(12);
  });

  test('is only offered where the user chooses', () => {
    expect(suggestedWait(topic(), 'good', d('2027-01-13'))).toBeNull();
    expect(suggestedWait(topic({ stage: 3 }), 'hard', d('2027-02-10'))).toBeNull();
    expect(suggestedWait(topic({ stage: 4 }), 'forgot', d('2027-02-10'))).toBeNull();
  });
});

test('a changed next date can be today but not earlier', () => {
  expect(setNextDate(topic(), d('2027-01-12'), d('2027-01-12')).due).toBe('2027-01-12');
  expect(() => setNextDate(topic(), d('2027-01-11'), d('2027-01-12'))).toThrow(DomainError);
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

describe('what was written in a review', () => {
  const written = (recall: string) => reviewTopic(topic(), 'good', d('2027-01-13'), { recall });

  test('is kept with the review, trimmed, and left out when empty', () => {
    expect(written(' Krebs\n  ATP \n').history).toEqual([{ date: '2027-01-13', result: 'good', recall: 'Krebs\n  ATP' }]);
    expect(written(' \n').history).toEqual([{ date: '2027-01-13', result: 'good' }]);
  });

  test('can be 5,000 characters, not more', () => {
    expect(written('x'.repeat(5000)).history?.[0]?.recall).toHaveLength(5000);
    expect(() => written('x'.repeat(5001))).toThrow(/at most 5000 characters. It has 5001/);
  });

  test('lastRecall is the newest text, skipping later reviews without any', () => {
    expect(lastRecall(topic())).toBeNull();
    const t = reviewTopic(reviewTopic(written('first'), 'hard', d('2027-01-16'), { recall: 'second' }), 'good', d('2027-01-19'));
    expect(lastRecall(t)).toEqual({ date: '2027-01-16', text: 'second' });
  });

  test('removing it changes only that text', () => {
    const t = reviewTopic(written('first'), 'hard', d('2027-01-16'), { recall: 'second' });
    const after = removeRecall(t, 0);
    expect(after).toEqual({ ...t, history: [{ date: '2027-01-13', result: 'good' }, t.history![1]] });
    expect(t.history?.[0]?.recall).toBe('first');
    expect(() => removeRecall(after, 0)).toThrow(/no text/);
    expect(() => removeRecall(t, 9)).toThrow(/no text/);
  });
});

describe('the note on what to work on', () => {
  const hard = (note: string) => reviewTopic(topic(), 'hard', d('2027-01-13'), { recall: 'ATP', note });

  test('is kept with the review, trimmed, and left out when empty', () => {
    expect(hard(' the Krebs cycle ').history).toEqual([{ date: '2027-01-13', result: 'hard', recall: 'ATP', note: 'the Krebs cycle' }]);
    expect(hard('  ').history).toEqual([{ date: '2027-01-13', result: 'hard', recall: 'ATP' }]);
    expect(hard('x'.repeat(500)).history?.[0]?.note).toHaveLength(500);
    expect(() => hard('x'.repeat(501))).toThrow(/note can be at most 500 characters. It has 501/);
  });

  test('applies until the next review, and through a restart', () => {
    const t = hard('the Krebs cycle');
    expect(currentNote(topic())).toBeNull();
    expect(currentNote(t)).toBe('the Krebs cycle');
    expect(currentNote(restartTopic(t, d('2027-01-14')))).toBe('the Krebs cycle');
    const next = reviewTopic(t, 'good', d('2027-01-16'));
    expect(currentNote(next)).toBeNull();
    expect(next.history?.[0]?.note).toBe('the Krebs cycle');
  });

  test('can be added, changed and removed later, changing nothing else', () => {
    const t = hard('');
    const added = setReviewNote(t, 0, ' order of steps ');
    expect(added).toEqual({ ...t, history: [{ ...t.history![0], note: 'order of steps' }] });
    expect(setReviewNote(added, 0, 'why').history?.[0]?.note).toBe('why');
    expect(setReviewNote(added, 0, ' ')).toEqual(t);
    expect(() => setReviewNote(t, 0, 'x'.repeat(501))).toThrow(/500/);
    expect(() => setReviewNote(t, 1, 'x')).toThrow(/no review/);
    expect(() => setReviewNote(restartTopic(t, d('2027-01-14')), 1, 'x')).toThrow(/no review/);
  });
});

describe('validateTopics', () => {
  test('accepts good data, including files from version 0.1', () => {
    expect(validateTopics([])).toEqual([]);
    expect(validateTopics([{ id: 't1', name: 'A', last: '2027-01-16', stage: 0, due: '2027-01-17' }])).toHaveLength(1);
    expect(validateTopics([{ ...topic(), history: [{ date: '2027-01-10', result: 'hard' }] }])).toHaveLength(1);
  });

  test('a topic saved up to 0.4.0 without a next date gets the one that would be suggested', () => {
    const load = (over: object) => validateTopics([{ id: 'a', name: 'A', last: '2027-02-15', stage: 4, due: null, ...over }])[0]!;
    const history = (before: string, result: string) => [{ date: before, result: 'good' }, { date: '2027-02-15', result }];
    expect(load({}).due).toBe('2027-03-15');
    expect(load({ history: [{ date: '2027-02-15', result: 'good' }] }).due).toBe('2027-04-15');
    expect(load({ history: history('2026-12-15', 'good') })).toEqual({
      id: 'a', name: 'A', last: '2027-02-15', stage: 4, due: '2027-06-15', history: history('2026-12-15', 'good'),
    });
    expect(load({ history: history('2026-12-15', 'hard') }).due).toBe('2027-04-15');
  });

  test('names the first problem', () => {
    expect(() => validateTopics({})).toThrow(/list/);
    expect(() => validateTopics([{ ...topic(), last: '2027-1-16' }])).toThrow(/last/);
    expect(() => validateTopics([{ ...topic(), stage: 5 }])).toThrow(/stage/);
    expect(() => validateTopics([{ ...topic(), notes: 5 }])).toThrow(/notes/);
    expect(() => validateTopics([topic(), topic()])).toThrow(/repeats/);
    expect(() => validateTopics([{ ...topic(), history: [{ date: '2027-01-10', result: 'okay' }] }])).toThrow(/history/);
    expect(() => validateTopics([{ ...topic(), history: {} }])).toThrow(/history/);
    expect(() => validateTopics([{ ...topic(), history: [{ date: '2027-01-10', result: 'good', recall: 5 }] }])).toThrow(/history/);
    expect(() => validateTopics([{ ...topic(), history: [{ date: '2027-01-10', result: 'good', note: 5 }] }])).toThrow(/history/);
  });
});
