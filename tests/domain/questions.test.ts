import { describe, expect, test } from 'vitest';
import { parseLocalDate as d } from '../../src/domain/localDate';
import {
  addQuestion, answersTo, changeQuestion, deleteQuestion, keepStudying, recordStudy, scoreOf, startStudy, stepStudy, studyForReview, studyInReview, suggestRating,
  weakQuestions,
  type AnswerResult, type StudySession,
} from '../../src/domain/questions';
import { validateTopics, type Topic } from '../../src/domain/topic';

const topic = (questions: string[] = [], over: Partial<Topic> = {}): Topic => ({
  id: 'a', name: 'A', last: d('2027-01-10'), stage: 1, due: d('2027-01-13'),
  ...(questions.length ? { questions: questions.map((id) => ({ id, question: `${id}?`, answer: `${id}!` })) } : {}), ...over,
});

/** The same "random" numbers every time, different for each seed. */
const seeded = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const random = seeded(7);
const answer = (session: StudySession, result: AnswerResult, text = '') => stepStudy(session, { kind: 'answer', result, text });
const ids = (session: StudySession) => session.queue.map((q) => q.id);

describe('editing', () => {
  test('a question needs both parts, which are trimmed and limited', () => {
    const added = addQuestion(topic(), 'q1', { question: ' Why? ', answer: ' Because\n of this ' });
    expect(added.questions).toEqual([{ id: 'q1', question: 'Why?', answer: 'Because\n of this' }]);
    expect(() => addQuestion(topic(), 'q', { question: ' ', answer: 'x' })).toThrow('Write the question');
    expect(() => addQuestion(topic(), 'q', { question: 'x', answer: '\n' })).toThrow('Write the answer');
    expect(() => addQuestion(topic(), 'q', { question: 'x'.repeat(1001), answer: 'x' })).toThrow('at most 1000');
    expect(() => addQuestion(topic(), 'q', { question: 'x', answer: 'x'.repeat(5001) })).toThrow('at most 5000');
  });

  test('changes and deletes one, keeping what was answered', () => {
    const studies = [{ date: d('2027-01-11'), after: 0, answers: [{ id: 'q1', question: 'q1?', result: 'got' as const }] }];
    const before = topic(['q1', 'q2'], { studies });
    const changed = changeQuestion(before, 'q1', { question: 'New?', answer: 'New' });
    expect(changed.questions?.map((q) => q.question)).toEqual(['New?', 'q2?']);
    expect(changed.studies).toBe(studies);
    const empty = deleteQuestion(deleteQuestion(before, 'q1'), 'q2');
    expect('questions' in empty).toBe(false);
    expect(empty.studies).toBe(studies);
    expect(() => deleteQuestion(empty, 'q1')).toThrow('not there any more');
    expect(() => changeQuestion(empty, 'q1', { question: 'x', answer: 'x' })).toThrow('not there any more');
  });
});

describe('scoreOf', () => {
  const score = (...results: AnswerResult[]) => scoreOf(results.map((result) => ({ result })));
  test('Missed 0, Partly half, Got it 1, each question the same', () => {
    expect(score('got', 'got', 'partly', 'missed')).toEqual({ points: 2.5, answered: 4, percent: 63 });
    expect(score('missed')).toEqual({ points: 0, answered: 1, percent: 0 });
    expect(score('got', 'got', 'partly')?.percent).toBe(83);
    expect(score()).toBeNull();
  });
});

describe('in a review', () => {
  test('80% suggests Good, 50% Hard, less Forgot', () => {
    expect([100, 80, 79, 50, 49, 0].map((percent) => suggestRating({ points: 0, answered: 1, percent }))).toEqual(['good', 'good', 'hard', 'hard', 'forgot', 'forgot']);
  });

  test('belongs to the next review made that day', () => {
    const study = { date: d('2027-01-12'), after: 1, answers: [{ id: 'q', question: 'q?', result: 'got' as const }], review: true as const };
    const studied = { date: d('2027-01-10'), result: 'studied' as const };
    const waiting = topic(['q'], { studies: [study], history: [studied] });
    expect(studyForReview(waiting, d('2027-01-12'))).toBe(study);
    expect(studyForReview(waiting, d('2027-01-13'))).toBeNull(); // not the next day
    // One logged for an earlier day in between doesn't take it.
    const logged = { ...waiting, history: [studied, { date: d('2027-01-11'), result: 'hard' as const }] };
    expect([studyInReview(logged, 1), studyForReview(logged, d('2027-01-12'))]).toEqual([null, study]);
    const reviewed = { ...logged, history: [...logged.history, { date: d('2027-01-12'), result: 'good' as const }] };
    expect([studyInReview(reviewed, 2), studyForReview(reviewed, d('2027-01-12'))]).toEqual([study, null]);
    // Starting over is not a review.
    const restarted = { ...waiting, history: [studied, { ...studied, date: d('2027-01-12') }] };
    expect([studyInReview(restarted, 1), studyForReview(restarted, d('2027-01-12'))]).toEqual([null, null]);
  });
});

describe('order', () => {
  test('every question once, in different orders', () => {
    const all = ['a', 'b', 'c', 'd', 'e', 'f'];
    const orders = Array.from({ length: 40 }, (_, i) => ids(startStudy(topic(all), 'all', seeded(i * 7919 + 1))));
    for (const order of orders) expect([...order].sort()).toEqual(all);
    expect(new Set(orders.map(String)).size).toBeGreaterThan(30);
    expect(new Set(orders.map((order) => order[0])).size).toBe(6);
  });

  test('with three or more, does not start with the one that started last time', () => {
    const studies = [{ date: d('2027-01-11'), after: 0, answers: [{ id: 'a', question: 'a?', result: 'got' as const }] }];
    const firsts = (questions: string[]) => new Set(Array.from({ length: 60 }, (_, i) =>
      startStudy(topic(questions, { studies }), 'all', seeded(i * 104729 + 1)).queue[0]!.id));
    expect(firsts(['a', 'b', 'c'])).toEqual(new Set(['b', 'c']));
    expect(firsts(['a', 'b'])).toEqual(new Set(['a', 'b']));
    expect(firsts(['a'])).toEqual(new Set(['a']));
  });
});

describe('a session', () => {
  /** Answers the whole round, each question by its id. */
  const round = (session: StudySession, results: Record<string, AnswerResult>) => {
    let s = session;
    while (s.phase !== 'done') s = answer(s, results[s.queue[0]!.id] ?? 'got');
    return s;
  };

  test('each question is asked once, then it is done', () => {
    let s = startStudy(topic(['a', 'b', 'c']), 'all', random);
    const [first, second, third] = ids(s);
    s = answer(answer(answer(s, 'missed', ' my try '), 'partly'), 'got');
    expect(s.phase).toBe('done');
    expect(s.answers).toEqual([
      { id: first, question: `${first}?`, result: 'missed', text: 'my try' },
      { id: second, question: `${second}?`, result: 'partly' },
      { id: third, question: `${third}?`, result: 'got' },
    ]);
    expect(() => answer(s, 'got')).toThrow('no question');
  });

  const many = Array.from({ length: 20 }, (_, i) => `q${i}`);
  const missing = (n: number) => Object.fromEntries(many.slice(0, n).map((id) => [id, 'missed' as const]));
  const nextRound = (n: number) => ids(keepStudying(round(startStudy(topic(many), 'all', random), missing(n)), random));

  test('another round has all that were not known, and about as many that were', () => {
    const queue = nextRound(8);
    expect(queue).toHaveLength(16);
    expect(new Set(queue).size).toBe(16);
    expect(queue).toEqual(expect.arrayContaining(many.slice(0, 8)));
    // Never only a question or two, and everything again when all were known or the set is small.
    expect(nextRound(1)).toHaveLength(5);
    expect(nextRound(1)).toContain('q0');
    expect(nextRound(0)).toHaveLength(5);
    expect(nextRound(20)).toHaveLength(20);
    expect(ids(keepStudying(round(startStudy(topic(['a', 'b', 'c', 'd']), 'all', random), { a: 'missed' }), random)).sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  test('a question that was got does come back: all do, within a few rounds', () => {
    let s = round(startStudy(topic(many), 'all', random), missing(1));
    const seen = new Set<string>();
    for (let i = 0; i < 5; i++) {
      s = keepStudying(s, random);
      ids(s).forEach((id) => seen.add(id));
      s = round(s, missing(1)); // q0 is never known
    }
    expect(seen.size).toBe(20);
  });

  test('later rounds keep the score, and do not start with the question just asked', () => {
    const s = round(startStudy(topic(['a', 'b', 'c']), 'all', random), { a: 'missed', b: 'partly' });
    for (let i = 0; i < 20; i++) expect(ids(keepStudying(s, random))[0]).not.toBe(s.lastAsked);
    const later = round(keepStudying(s, random), {});
    expect(later.answers).toBe(s.answers);
    expect(later).toMatchObject({ phase: 'done', round: 2, unanswered: 0 });
  });

  test('stopping leaves the rest unanswered, without counting them as missed', () => {
    const s = stepStudy(answer(startStudy(topic(['a', 'b', 'c', 'd']), 'all', random), 'missed'), { kind: 'finish' });
    expect([s.phase, s.unanswered, s.answers.length]).toEqual(['done', 3, 1]);
    expect(() => keepStudying(s, random)).toThrow('first');
  });

  test('a later round can be stopped, and followed by another', () => {
    const s = keepStudying(round(startStudy(topic(['a', 'b']), 'all', random), {}), random);
    const stopped = stepStudy(s, { kind: 'finish' });
    expect(stopped).toMatchObject({ phase: 'done', unanswered: 0 });
    expect(keepStudying(stopped, random).queue).toHaveLength(2);
  });

  test('an answer that is too long is refused', () => {
    expect(() => answer(startStudy(topic(['a']), 'all', random), 'got', 'x'.repeat(5001))).toThrow('at most 5000');
  });
});

describe('what is kept', () => {
  test('a study leaves the schedule and the history as they were', () => {
    const before = topic(['a'], { history: [{ date: d('2027-01-10'), result: 'studied' }] });
    const s = answer(startStudy(before, 'all', random), 'got', 'yes');
    const after = recordStudy(before, s, d('2027-01-12'));
    const { studies, ...rest } = after;
    expect(rest).toEqual(before);
    expect(studies).toEqual([{ date: '2027-01-12', after: 1, answers: [{ id: 'a', question: 'a?', result: 'got', text: 'yes' }] }]);
    expect(() => recordStudy(before, stepStudy(startStudy(before, 'all', random), { kind: 'finish' }), d('2027-01-12'))).toThrow('No question');
  });

  test('the latest answer decides which questions are weak', () => {
    const study = (day: string, results: Record<string, AnswerResult>) => ({
      date: d(day), after: 0, answers: Object.entries(results).map(([id, result]) => ({ id, question: `${id}?`, result })),
    });
    const t = topic(['a', 'b', 'c', 'never'], {
      studies: [study('2027-01-11', { a: 'missed', b: 'got', c: 'partly' }), study('2027-01-12', { a: 'got', b: 'partly' })],
    });
    expect(answersTo(t, 'a')).toMatchObject([{ date: '2027-01-12', result: 'got' }, { date: '2027-01-11', result: 'missed' }]);
    expect(answersTo(t, 'never')).toEqual([]);
    expect(weakQuestions(t).map((q) => q.id)).toEqual(['b', 'c']);
    expect(ids(startStudy(t, 'weak', random)).sort()).toEqual(['b', 'c']);
    expect(() => startStudy(topic(['a']), 'weak', random)).toThrow('no questions');
    expect(() => startStudy(topic(), 'all', random)).toThrow('no questions');
  });

  test('broken data is found when loading', () => {
    const ok = topic(['a'], { studies: [{ date: d('2027-01-11'), after: 0, unanswered: 2, answers: [{ id: 'a', question: 'a?', result: 'got', text: 'x' }] }] });
    expect(validateTopics([ok])).toEqual([ok]);
    expect(() => validateTopics([{ ...ok, questions: [{ id: 'a', question: 'x' }] }])).toThrow('invalid question');
    const study = ok.studies![0]!;
    for (const bad of [{ date: 'x' }, { after: -1 }, { unanswered: 0.5 }, { answers: [] }, { answers: [{ id: 'a', question: 'a?', result: 'good' }] }]) {
      expect(() => validateTopics([{ ...ok, studies: [{ ...study, ...bad }] }])).toThrow('invalid study');
    }
  });
});
