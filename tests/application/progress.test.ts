import { beforeEach, expect, test } from 'vitest';
import { TopicWorkspace } from '../../src/application/topicWorkspace';
import { GetProgress, type GetProgressInput } from '../../src/application/usecases/getProgress';
import { parseLocalDate as d } from '../../src/domain/localDate';
import { byPeriod, periodUnit, resultsOf } from '../../src/domain/progress';
import type { AnswerResult } from '../../src/domain/questions';
import type { HistoryResult, Topic } from '../../src/domain/topic';
import { MemoryTopicRepository } from '../../src/infrastructure/memory/memoryAdapters';

const clock = { now: () => new Date(2027, 0, 31, 10), today: () => d('2027-01-31') };
const history = (...entries: [string, HistoryResult][]) => entries.map(([date, result]) => ({ date: d(date), result }));
const study = (date: string, ...results: AnswerResult[]) => ({
  date: d(date), after: 0, answers: results.map((result, i) => ({ id: `q${i}`, question: '?', result })),
});
const topic = (id: string, name: string, over: Partial<Topic>): Topic => ({ id, name, last: d('2027-01-30'), stage: 1, due: d('2027-02-02'), ...over });

const topics = [
  topic('a', 'Cells', {
    subject: 'Biology', subjectColor: 'blue',
    history: history(['2026-06-01', 'studied'], ['2026-06-02', 'forgot'], ['2027-01-20', 'hard'], ['2027-01-30', 'good'], ['2027-01-30', 'hard']),
    studies: [study('2027-01-30', 'got', 'got', 'partly', 'missed')],
  }),
  topic('b', 'Atoms', { subject: 'Physics', subjectColor: 'green', history: history(['2027-01-29', 'good']), archived: true }),
  topic('c', 'Rome', { history: history(['2027-01-30', 'studied']) }),
  topic('e', 'Enzymes', { subject: 'biology', subjectColor: 'blue', history: history(['2027-01-31', 'forgot']) }),
];

let workspace: TopicWorkspace;
beforeEach(async () => {
  workspace = new TopicWorkspace(new MemoryTopicRepository(topics));
  await workspace.load();
});
const progress = (input: Partial<GetProgressInput> = {}) => new GetProgress(workspace, clock).execute({ measure: 'reviews', range: 'month', ...input });

test('each day of a topic has one result; being studied is none', () => {
  expect(resultsOf(topics[0]!, 'reviews')).toEqual([
    { date: '2026-06-02', points: 0, count: 1 }, { date: '2027-01-20', points: 0.5, count: 1 }, { date: '2027-01-30', points: 1.5, count: 2 },
  ]);
  expect(resultsOf(topics[0]!, 'questions')).toEqual([{ date: '2027-01-30', points: 2.5, count: 4 }]);
  expect(resultsOf(topics[2]!, 'reviews')).toEqual([]);
});

test('every topic by default, archived ones too, with the weakest first', () => {
  const all = progress();
  expect(all).toMatchObject({ from: '2027-01-02', unit: 'week', chosenIds: [], total: { percent: 60, count: 5 } });
  expect(all.choices.map((t) => t.name)).toEqual(['Atoms', 'Cells', 'Enzymes', 'Rome']);
  expect(all.topics.map((t) => [t.name, t.percent, t.count, t.archived])).toEqual([
    ['Enzymes', 0, 1, false], ['Cells', 67, 3, false], ['Atoms', 100, 1, true],
  ]);
  expect(all.average).toEqual([
    { from: '2027-01-18', to: '2027-01-24', percent: 50, count: 1 }, { from: '2027-01-25', to: '2027-01-31', percent: 63, count: 4 },
  ]);
});

test('one subject, or chosen topics in it', () => {
  const biology = progress({ subject: { name: 'Biology' } });
  expect(biology.choices.map((t) => t.name)).toEqual(['Cells', 'Enzymes']);
  expect(biology.total).toEqual({ percent: 50, count: 4 });
  expect(progress({ topicIds: ['b', 'e'] }).topics.map((t) => t.name)).toEqual(['Enzymes', 'Atoms']);
  // A choice outside the subject, or gone, doesn't empty the graph.
  expect(progress({ subject: { name: 'Biology' }, topicIds: ['b', 'gone'] })).toMatchObject({ chosenIds: [], total: biology.total });
});

test('questions, and how far back', () => {
  expect(progress({ measure: 'questions' })).toMatchObject({ total: { percent: 63, count: 4 }, topics: [{ name: 'Cells', points: [{ percent: 63, count: 4 }] }] });
  const all = progress({ range: 'all' });
  expect(all).toMatchObject({ from: '2026-06-02', unit: 'month' });
  // A topic's line has the same periods as the average.
  expect(all.topics.find((t) => t.name === 'Cells')!.points).toEqual([
    { from: '2026-06-02', to: '2026-06-30', percent: 0, count: 1 }, { from: '2027-01-01', to: '2027-01-31', percent: 67, count: 3 },
  ]);
  expect(all.average[0]).toEqual({ from: '2026-06-02', to: '2026-06-30', percent: 0, count: 1 });
  expect(all.average.at(-1)).toMatchObject({ from: '2027-01-01', to: '2027-01-31' });
  expect(progress({ range: 'year' }).from).toBe('2026-02-01');
  expect(progress({ topicIds: ['c'] })).toMatchObject({ chosenIds: ['c'], total: null, topics: [], average: [] });
  expect(progress({ topicIds: ['c'], range: 'all' }).from).toBe('2027-01-31');
});

test('periods get longer with the time shown', () => {
  expect([periodUnit(d('2027-01-18'), d('2027-01-31')), periodUnit(d('2027-01-17'), d('2027-01-31')), periodUnit(d('2026-09-01'), d('2027-01-31'))])
    .toEqual(['day', 'week', 'month']);
  // The month running now ends today, and the first one starts where the graph does.
  expect(byPeriod([{ date: d('2026-08-20'), points: 1, count: 1 }, { date: d('2027-01-02'), points: 1, count: 2 }], d('2026-08-15'), d('2027-01-10')))
    .toEqual([{ from: '2026-08-15', to: '2026-08-31', points: 1, count: 1 }, { from: '2027-01-01', to: '2027-01-10', points: 1, count: 2 }]);
});
