import { beforeEach, expect, test } from 'vitest';
import { TopicWorkspace } from '../../src/application/topicWorkspace';
import { AddQuestion, ChangeQuestion, DeleteQuestion } from '../../src/application/usecases/editQuestions';
import { GetPastReviews } from '../../src/application/usecases/getPastReviews';
import { GetQuestions, type GetQuestionsInput } from '../../src/application/usecases/getQuestions';
import { ListTopics } from '../../src/application/usecases/listTopics';
import { ReviewTopic } from '../../src/application/usecases/reviewTopic';
import { KeepStudying, ShowStudy, StartStudy, StepStudy, StudyInReview } from '../../src/application/usecases/studyQuestions';
import { UndoLastChange } from '../../src/application/usecases/undoLastChange';
import { parseLocalDate as d } from '../../src/domain/localDate';
import type { AnswerResult, StudySession } from '../../src/domain/questions';
import { MemoryTopicRepository } from '../../src/infrastructure/memory/memoryAdapters';

const clock = { now: () => new Date(2027, 0, 20, 10), today: () => d('2027-01-20') };
const random = { next: () => 0 };
let n = 0;
/** Gives q1, q2…, skipping taken ones. */
const ids = { next: (taken: ReadonlySet<string>) => { n = 0; do n++; while (taken.has(`q${n}`)); return `q${n}`; } };

let repo: MemoryTopicRepository;
let workspace: TopicWorkspace;
beforeEach(async () => {
  repo = new MemoryTopicRepository([{ id: 'a', name: 'Cells', last: d('2027-01-17'), stage: 1, due: d('2027-01-20') }]);
  workspace = new TopicWorkspace(repo);
  await workspace.load();
});

const add = (question: string) => new AddQuestion(workspace, ids).execute({ id: 'a', question, answer: `${question} answer` });
const questions = (options: Partial<GetQuestionsInput> = {}) => new GetQuestions(workspace, clock).execute({ id: 'a', ...options });
/** In the order they were added. */
const added = () => [...questions().questions].reverse();
const undo = () => new UndoLastChange(workspace).execute();
const start = (scope: 'all' | 'weak' = 'all') => new StartStudy(workspace, random).execute({ id: 'a', scope });
const show = (session: StudySession) => new ShowStudy(workspace, clock).execute({ id: 'a', session });
const step = async (session: StudySession, result: AnswerResult | 'finish', text = '') =>
  (await new StepStudy(workspace, clock).execute({
    id: 'a', session, step: result === 'finish' ? { kind: result } : { kind: 'answer', result, text },
  })).session;

test('questions are added, changed and deleted, and each change can be undone', async () => {
  expect(await add('One')).toEqual({ kind: 'question-added', name: 'Cells' });
  await add('Two');
  expect(questions().questions).toEqual([
    { id: 'q2', question: 'Two', answer: 'Two answer', last: null, stats: null, history: [] },
    { id: 'q1', question: 'One', answer: 'One answer', last: null, stats: null, history: [] },
  ]);
  expect(questions()).toMatchObject({ total: 2, score: null });
  expect(new ListTopics(workspace, clock).execute().due[0]?.questionCount).toBe(2);
  await new ChangeQuestion(workspace).execute({ id: 'a', questionId: 'q1', question: '1', answer: 'A' });
  expect(added()[0]?.question).toBe('1');
  await undo();
  expect(added()[0]?.question).toBe('One');
  await new DeleteQuestion(workspace).execute({ id: 'a', questionId: 'q1' });
  expect(added().map((q) => q.id)).toEqual(['q2']);
  await undo();
  expect(added().map((q) => q.id)).toEqual(['q1', 'q2']);
  await expect(add(' ')).rejects.toThrow('Write the question');
});

test('the first round is saved, without touching the schedule', async () => {
  await add('One');
  await add('Two');
  const before = repo.saved[0]!;
  let session = start('all');
  const first = show(session);
  expect(first).toMatchObject({ phase: 'answering', number: 1, total: 2, score: null, current: { last: null } });
  session = await step(session, 'missed', 'a guess');
  expect(repo.saved[0]).toBe(before); // nothing saved half way
  expect(show(session)).toMatchObject({ number: 2, total: 2 });
  session = await step(session, 'got');
  const { studies, ...rest } = repo.saved[0]!;
  expect(rest).toEqual(before);
  expect(studies).toHaveLength(1);
  expect(show(session)).toMatchObject({
    phase: 'done', round: 1, current: null, canKeepStudying: true, results: { missed: 1, partly: 0, got: 1 },
    score: { points: 1, answered: 2, percent: 50 },
  });
  session = new KeepStudying(random).execute(session);
  expect(show(session)).toMatchObject({ phase: 'practicing', round: 2, number: 1, total: 2, results: { missed: 0, partly: 0, got: 0 } });
  session = await step(await step(session, 'got'), 'partly');
  expect(show(session)).toMatchObject({ phase: 'done', score: { percent: 50 }, results: { missed: 0, partly: 1, got: 1 } });
  expect(repo.saved[0]!.studies).toBe(studies);
  expect(questions()).toMatchObject({ weakCount: 1 });
  expect(start('weak').queue.map((q) => q.id)).toEqual([first.current!.id]);
  await undo();
  expect(repo.saved[0]).toEqual(before);
});

test('stopping keeps what was answered, and saves nothing if that is nothing', async () => {
  await add('One');
  await add('Two');
  await step(start(), 'finish');
  expect(repo.saved[0]!.studies).toBeUndefined();
  const stopped = await step(await step(start(), 'partly'), 'finish');
  expect(show(stopped)).toMatchObject({ phase: 'done', unanswered: 1, canKeepStudying: false, score: { points: 0.5, answered: 1, percent: 50 } });
  expect(repo.saved[0]!.studies).toMatchObject([{ unanswered: 1 }]);
});

test('past reviews show studies between the reviews, with the questions as they were asked', async () => {
  await add('One');
  const review = (rating: 'good' | 'hard') => new ReviewTopic(workspace, clock).execute({ id: 'a', rating });
  await step(start(), 'got', 'first');
  await review('good');
  await step(start(), 'partly', 'second');
  await new DeleteQuestion(workspace).execute({ id: 'a', questionId: 'q1' });
  const past = () => new GetPastReviews(workspace, clock).execute('a').entries;
  expect(past().map((e) => e.result)).toEqual(['questions', 'good', 'questions']);
  expect(past()[0]).toEqual({
    result: 'questions', index: 1, date: '2027-01-20', score: { points: 0.5, answered: 1, percent: 50 }, unanswered: 0,
    answers: [{ question: 'One', result: 'partly', text: 'second' }],
  });
  await review('hard');
  expect(past().map((e) => e.result)).toEqual(['hard', 'questions', 'good', 'questions']);
  // A new question doesn't take over the deleted one's answers.
  await add('New');
  expect(questions().questions).toMatchObject([{ id: 'q2', last: null }]);
});

test('questions answered in a review suggest a rating, and are saved with that review', async () => {
  await add('One');
  await add('Two');
  const inReview = (session: StudySession | null = null) => new StudyInReview(new StartStudy(workspace, random)).execute({ id: 'a', session });
  const review = () => new ReviewTopic(workspace, clock).execute({ id: 'a', rating: 'good' });
  const topic = () => { const { due, later } = new ListTopics(workspace, clock).execute(); return [...due, ...later][0]!; };
  const past = () => new GetPastReviews(workspace, clock).execute('a').entries;
  const schedule = () => { const { last, stage, due } = repo.saved[0]!; return { last, stage, due }; };
  const before = schedule();

  // Studying on its own suggests nothing.
  await step(await step(start(), 'got'), 'got');
  expect(topic().reviewScore).toBeNull();

  // Stopping early shows the score, without a suggestion.
  await step(await step(inReview(), 'got'), 'finish');
  expect(topic().reviewScore).toMatchObject({ score: { percent: 100 }, unanswered: 1, suggested: null });

  // A session started before counts once it goes on in the review. The last one is used.
  await step(inReview(await step(start(), 'got')), 'missed');
  expect(topic().reviewScore).toEqual({ score: { points: 1, answered: 2, percent: 50 }, unanswered: 0, suggested: 'hard' });
  expect(schedule()).toEqual(before);

  await review();
  expect(topic().reviewScore).toBeNull();
  expect(past().map((e) => e.result)).toEqual(['good', 'questions', 'questions']);
  expect(past()[0]).toMatchObject({ questions: { score: { percent: 50 }, answers: [{ result: 'got' }, { result: 'missed' }] } });
  await undo();
  expect(topic().reviewScore).toMatchObject({ suggested: 'hard' });
  await undo();
  expect(topic().reviewScore).toMatchObject({ suggested: null });
});

test('only some of the questions never count for a review', async () => {
  await add('One');
  await add('Two');
  await step(await step(start(), 'got'), 'missed');
  await step(new StudyInReview(new StartStudy(workspace, random)).execute({ id: 'a', session: start('weak') }), 'got');
  expect(new ListTopics(workspace, clock).execute().due[0]!.reviewScore).toBeNull();
});

test('if saving fails, the session can go on from where it was', async () => {
  await add('One');
  const session = start();
  repo.save = async () => { throw new Error('disk full'); };
  await expect(step(session, 'got')).rejects.toThrow('disk full');
  expect(show(session).current?.id).toBe('q1');
});

test('the list can be searched and sorted by how each question has gone', async () => {
  for (const name of ['Never asked', 'Always got', 'Mixed', 'Always missed']) await add(name);
  const results: Record<string, AnswerResult[]> = { 'Always got': ['got', 'got'], Mixed: ['missed', 'got'], 'Always missed': ['missed', 'missed'] };
  for (const time of [0, 1]) {
    await workspace.mutate((topics) => ({
      topics: topics.map((t) => ({
        ...t, studies: [...(t.studies ?? []), {
          date: d(`2027-01-1${time}`), after: 0,
          answers: t.questions!.filter((q) => results[q.question]).map(({ id, question }) => ({ id, question, result: results[question]![time]!, text: `try ${time}` })),
        }],
      })),
      result: { kind: 'studied-questions', name: 'Cells' },
    }));
  }
  const names = (options: Partial<GetQuestionsInput> = {}) => questions(options).questions.map((q) => q.question);
  expect(names()).toEqual(['Always missed', 'Mixed', 'Always got', 'Never asked']);
  expect(names({ sort: 'weakest' })).toEqual(['Always missed', 'Mixed', 'Always got', 'Never asked']);
  expect(names({ sort: 'strongest' })).toEqual(['Always got', 'Mixed', 'Always missed', 'Never asked']);
  expect(names({ query: ' ALWAYS ' })).toEqual(['Always missed', 'Always got']);
  expect(names({ query: 'answer' })).toEqual([]); // the answers aren't shown, so they aren't searched
  expect(names({ query: 'always', editing: 'q1' })).toEqual(['Always missed', 'Always got', 'Never asked']);
  expect(questions({ query: 'zzz' })).toMatchObject({ total: 4, questions: [], score: { points: 3, answered: 6, percent: 50 } });
  expect(questions().questions[1]).toMatchObject({
    stats: { answered: 2, percent: 50, counts: { missed: 1, partly: 0, got: 1 } },
    history: [{ date: '2027-01-11', result: 'got', text: 'try 1' }, { date: '2027-01-10', result: 'missed', text: 'try 0' }],
  });
});
