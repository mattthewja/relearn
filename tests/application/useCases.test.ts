import { beforeEach, describe, expect, test } from 'vitest';
import { ReadOnlyError, TopicsUnreadableError } from '../../src/application/errors';
import type { Clock, IdGenerator, TopicRepository } from '../../src/application/ports';
import { TopicWorkspace } from '../../src/application/topicWorkspace';
import { AddTopic } from '../../src/application/usecases/addTopic';
import { ArchiveSubject, ArchiveTopic } from '../../src/application/usecases/archiveTopics';
import { CheckDailyReminder } from '../../src/application/usecases/checkDailyReminder';
import { DeleteRecall } from '../../src/application/usecases/deleteRecall';
import { DeleteTopic } from '../../src/application/usecases/deleteTopic';
import { GetCalendarMonth } from '../../src/application/usecases/getCalendarMonth';
import { GetPastReviews } from '../../src/application/usecases/getPastReviews';
import { ListLoggableTopics } from '../../src/application/usecases/listLoggableTopics';
import { ListTopics } from '../../src/application/usecases/listTopics';
import { LoadTopics } from '../../src/application/usecases/loadTopics';
import { LogPastReview } from '../../src/application/usecases/logPastReview';
import { RenameTopic } from '../../src/application/usecases/renameTopic';
import { ReviewTopic } from '../../src/application/usecases/reviewTopic';
import { SetNextDate } from '../../src/application/usecases/setNextDate';
import {
  ApplyStartupSettings, GetAbout, GetSettings, SetOpenAtLogin, SetReminderTime, SetRemindersOn, SetTheme, SetWeekStart,
} from '../../src/application/usecases/settingsUseCases';
import { SetReviewNote } from '../../src/application/usecases/setReviewNote';
import { SetTopicNotes } from '../../src/application/usecases/setTopicNotes';
import { SetTopicSubject } from '../../src/application/usecases/setTopicSubject';
import { UndoLastChange } from '../../src/application/usecases/undoLastChange';
import { localDateOf, parseLocalDate as d, type LocalDate } from '../../src/domain/localDate';
import { DEFAULT_SETTINGS } from '../../src/application/settings';
import { parseTimeOfDay } from '../../src/domain/timeOfDay';
import type { Topic } from '../../src/domain/topic';
import {
  MemoryAppInfo, MemoryAutostart, MemoryNotifier, MemorySettingsRepository, MemoryTopicRepository, MemoryWindowTheme,
} from '../../src/infrastructure/memory/memoryAdapters';

class FixedClock implements Clock {
  constructor(public moment: Date) {}
  now() { return this.moment; }
  today(): LocalDate { return localDateOf(this.moment); }
}

class CountingIds implements IdGenerator {
  private n = 0;
  next() { return `id${++this.n}`; }
}

const seed: Topic[] = [
  { id: 'a', name: 'Photosynthesis', last: d('2027-01-17'), stage: 1, due: d('2027-01-20') },
  { id: 'b', name: 'Mitosis', last: d('2027-01-01'), stage: 4, due: d('2027-03-05') },
  { id: 'c', name: 'Enzymes', last: d('2027-01-19'), stage: 0, due: d('2027-01-22') },
];

let repo: MemoryTopicRepository;
let workspace: TopicWorkspace;
let clock: FixedClock;

beforeEach(async () => {
  repo = new MemoryTopicRepository(seed);
  workspace = new TopicWorkspace(repo);
  clock = new FixedClock(new Date(2027, 0, 20, 10, 0));
  await new LoadTopics(workspace).execute();
});

describe('ListTopics', () => {
  test('sorts topics into the two lists, with what each rating would give', () => {
    const list = new ListTopics(workspace, clock).execute();
    expect(list.today).toBe('2027-01-20');
    expect(list.due.map((t) => t.id)).toEqual(['a']);
    expect(list.later.map((t) => t.id)).toEqual(['c', 'b']);
    expect(list.due[0]?.ratingOutcomes).toEqual({ forgot: '2027-01-21', hard: '2027-01-23', good: '2027-01-27' });
    expect(list.later[0]?.daysUntilDue).toBe(2);
    // Enzymes was postponed by hand and its 1-day step is over, so good moves on.
    expect(list.later[0]?.ratingOutcomes).toEqual({ forgot: '2027-01-21', hard: '2027-01-21', good: '2027-01-23' });
    expect(list.later[0]?.reviewIsEarly).toBe(false);
    expect(list.due[0]?.suggestedWaits).toEqual({ forgot: null, hard: null, good: null });
    // Mitosis is past the fixed steps: the user chooses the wait, except after Forgot.
    expect(list.later[1]?.ratingOutcomes).toEqual({ forgot: '2027-01-21', hard: null, good: null });
    expect(list.later[1]?.suggestedWaits)
      .toEqual({ forgot: null, hard: { count: 1, unit: 'months' }, good: { count: 1, unit: 'months' } });
  });

  test('filters by name, ignoring case', () => {
    const list = new ListTopics(workspace, clock).execute({ query: 'MIT' });
    expect([...list.due, ...list.later].map((t) => t.name)).toEqual(['Mitosis']);
    expect(list.total).toBe(3);
  });
});

describe('ListTopics for one day of the calendar', () => {
  const on = (date: string) => {
    const { due, later } = new ListTopics(workspace, clock).execute({ on: d(date) });
    return { due: due.map((t) => t.id), later: later.map((t) => t.id) };
  };

  test('keeps the same lists, with topics due or done that day', async () => {
    expect(on('2027-01-20')).toEqual({ due: ['a'], later: [] });
    expect(on('2027-01-22')).toEqual({ due: [], later: ['c'] });
    await new ReviewTopic(workspace, clock).execute({ id: 'a', rating: 'hard' }); // next due Jan 23
    expect(on('2027-01-20')).toEqual({ due: [], later: ['a'] });
    expect(on('2027-01-23')).toEqual({ due: [], later: ['a'] });
  });

  test('late topics are on today; one reviewed with a chosen wait is on both days', async () => {
    clock.moment = new Date(2027, 0, 24, 10, 0);
    expect(on('2027-01-20')).toEqual({ due: [], later: [] });
    expect(on('2027-01-24')).toEqual({ due: ['a', 'c'], later: [] });
    await new SetNextDate(workspace, clock).execute({ id: 'b', date: d('2027-02-01') });
    clock.moment = new Date(2027, 1, 1, 10, 0);
    await new ReviewTopic(workspace, clock).execute({ id: 'b', rating: 'good', wait: { count: 2, unit: 'weeks' } });
    expect(on('2027-02-01').later).toEqual(['b']);
    expect(on('2027-02-15').later).toEqual(['b']);
  });

  test('every day lists exactly the topics its calendar entries name', async () => {
    await new ReviewTopic(workspace, clock).execute({ id: 'c', rating: 'good' });
    for (const day of new GetCalendarMonth(workspace, clock).execute().days) {
      const lists = on(day.date);
      expect([...lists.due, ...lists.later].sort())
        .toEqual([...new Set(day.entries.map((e) => e.topicId))].sort());
    }
  });
});

describe('reviewing early', () => {
  test('good keeps the step, as the list says beforehand, and undo restores everything', async () => {
    clock.moment = new Date(2027, 0, 18, 10, 0); // Photosynthesis is due in 2 days
    const listed = () => new ListTopics(workspace, clock).execute().later.find((t) => t.id === 'a');
    const before = repo.saved.find((t) => t.id === 'a') ?? seed[0];
    expect(listed()).toMatchObject({
      reviewIsEarly: true, ratingOutcomes: { forgot: '2027-01-19', hard: '2027-01-21', good: '2027-01-21' },
    });
    expect(await new ReviewTopic(workspace, clock).execute({ id: 'a', rating: 'good' }))
      .toEqual({ kind: 'reviewed', topicId: 'a', recall: null, note: null, name: 'Photosynthesis', rating: 'good', due: '2027-01-21' });
    expect(repo.saved.find((t) => t.id === 'a')).toMatchObject({
      stage: 1, last: '2027-01-18', history: [{ date: '2027-01-18', result: 'good' }],
    });
    await new UndoLastChange(workspace).execute();
    expect(repo.saved.find((t) => t.id === 'a')).toEqual(before);
  });
});

test('every good after the fixed steps asks for a wait, with the next suggestion', async () => {
  const review = new ReviewTopic(workspace, clock);
  const listed = () => {
    const { due, later } = new ListTopics(workspace, clock).execute();
    return [...due, ...later].find((t) => t.id === 'b')!;
  };
  const suggested: number[] = [];
  for (let i = 0; i < 6; i++) {
    const [y, m, day] = listed().due.split('-').map(Number) as [number, number, number];
    clock.moment = new Date(y, m - 1, day, 10, 0);
    expect(listed()).toMatchObject({ section: 'due', ratingOutcomes: { good: null, hard: null } });
    const saves = repo.saves;
    await expect(review.execute({ id: 'b', rating: 'good' })).rejects.toThrow(/Choose when/);
    expect(repo.saves).toBe(saves);
    const wait = listed().suggestedWaits.good!;
    suggested.push(wait.count);
    await review.execute({ id: 'b', rating: 'good', wait });
    expect(listed().stage).toBe(4);
  }
  expect(suggested).toEqual([4, 8, 12, 12, 12, 12]); // Mitosis had waited 2 months
});

describe('logging a past review', () => {
  const loggable = (day: string, query = '') => new ListLoggableTopics(workspace, clock).execute({ day: d(day), query });

  test('offers the topics not studied since, with what each rating would give from that day', () => {
    const { list, unavailable } = loggable('2027-01-18');
    expect([list.due.map((t) => t.id), list.later.map((t) => t.id)]).toEqual([['a'], ['b']]);
    expect(list.due[0]).toMatchObject({
      reviewIsEarly: true, ratingOutcomes: { forgot: '2027-01-19', hard: '2027-01-21', good: '2027-01-21' },
    });
    expect(unavailable).toEqual([
      { topicId: 'c', name: 'Enzymes', lastReviewed: '2027-01-19' },
    ]);
    const one = (id: string) => new ListLoggableTopics(workspace, clock).execute({ day: d('2027-01-18'), id });
    expect(one('b').list.later.map((t) => t.id)).toEqual(['b']);
    expect(one('c')).toMatchObject({ list: { due: [], later: [] }, unavailable: [{ topicId: 'c' }] });
    expect(loggable('2027-01-18', 'enz')).toMatchObject({ list: { due: [], later: [] }, unavailable: [{ topicId: 'c' }] });
  });

  test('saves what the list said, shows on that day, and undo restores everything', async () => {
    const log = await new LogPastReview(workspace, clock).execute({ id: 'a', rating: 'forgot', day: d('2027-01-18'), note: 'ATP' });
    expect(log).toEqual({
      kind: 'reviewed', topicId: 'a', name: 'Photosynthesis', rating: 'forgot', due: '2027-01-19', recall: null, note: 'ATP',
      loggedOn: '2027-01-18',
    });
    const days = new GetCalendarMonth(workspace, clock).execute().days;
    expect(days[17]?.entries).toEqual([{ topicId: 'a', name: 'Photosynthesis', kind: 'forgot', subject: null, subjectColor: null }]);
    expect(await new UndoLastChange(workspace).execute())
      .toEqual({ kind: 'undone', review: { topicId: 'a', recall: null, note: 'ATP', loggedOn: '2027-01-18' } });
    expect(repo.saved).toEqual(seed);
  });

  test('a chosen wait counts from the day of the review', async () => {
    const log = new LogPastReview(workspace, clock);
    await expect(log.execute({ id: 'b', rating: 'good', day: d('2027-01-10') })).rejects.toThrow(/Choose when/);
    expect(repo.saves).toBe(0);
    expect(await log.execute({ id: 'b', rating: 'good', day: d('2027-01-10'), wait: { count: 2, unit: 'months' } }))
      .toMatchObject({ kind: 'reviewed', due: '2027-03-10' });
  });

  test('refused days save nothing', async () => {
    const log = (day: string) => new LogPastReview(workspace, clock).execute({ id: 'a', rating: 'good', day: d(day) });
    await expect(log('2027-01-16')).rejects.toThrow(/after that day/);
    await expect(log('2027-01-21')).rejects.toThrow(/future/);
    expect(repo.saves).toBe(0);
  });
});

describe('changing topics', () => {
  test('add, review, set date, rename, notes and delete are saved', async () => {
    const add = await new AddTopic(workspace, clock, new CountingIds()).execute({ name: ' Krebs ', studied: d('2027-01-19') });
    expect(add).toEqual({ kind: 'added', name: 'Krebs', due: '2027-01-20' });

    expect(await new ReviewTopic(workspace, clock).execute({ id: 'a', rating: 'hard' }))
      .toEqual({ kind: 'reviewed', topicId: 'a', name: 'Photosynthesis', rating: 'hard', due: '2027-01-23', recall: null, note: null });

    expect(await new SetNextDate(workspace, clock).execute({ id: 'b', date: d('2027-03-01') }))
      .toEqual({ kind: 'date-set', name: 'Mitosis', due: '2027-03-01' });

    await new RenameTopic(workspace).execute({ id: 'c', name: 'Enzyme kinetics' });
    expect(await new SetTopicNotes(workspace).execute({ id: 'c', notes: 'Ch. 6' }))
      .toEqual({ kind: 'notes-saved', name: 'Enzyme kinetics' });
    await new DeleteTopic(workspace).execute({ id: 'id1' });

    expect(repo.saves).toBe(6);
    expect(repo.saved.find((t) => t.id === 'c')).toMatchObject({ name: 'Enzyme kinetics', notes: 'Ch. 6' });
    expect(repo.saved.find((t) => t.id === 'b')?.due).toBe('2027-03-01');
    expect(repo.saved.some((t) => t.id === 'id1')).toBe(false);
  });

  test('undo restores the previous list and saves it', async () => {
    await new DeleteTopic(workspace).execute({ id: 'a' });
    expect(repo.saved).toHaveLength(2);
    expect(await new UndoLastChange(workspace).execute()).toEqual({ kind: 'undone', review: null });
    expect(repo.saved).toHaveLength(3);
    expect(await new UndoLastChange(workspace).execute()).toBeNull();
  });

  test('a rule broken in the domain changes nothing', async () => {
    await expect(new RenameTopic(workspace).execute({ id: 'a', name: '  ' })).rejects.toThrow('needs a name');
    expect(repo.saves).toBe(0);
    expect(workspace.canUndo).toBe(false);
  });

  test('changes run one at a time, so none is lost', async () => {
    const ids = new CountingIds();
    const add = new AddTopic(workspace, clock, ids);
    await Promise.all([
      add.execute({ name: 'One', studied: d('2027-01-20') }),
      add.execute({ name: 'Two', studied: d('2027-01-20') }),
      new ReviewTopic(workspace, clock).execute({ id: 'a', rating: 'good' }),
    ]);
    expect(repo.saved.map((t) => t.name)).toEqual(['Photosynthesis', 'Mitosis', 'Enzymes', 'One', 'Two']);
    expect(repo.saved[0]?.stage).toBe(2);
  });

  test('if saving fails, the change is rolled back', async () => {
    const failing: TopicRepository = { load: async () => [...seed], save: async () => { throw new Error('disk full'); } };
    const ws = new TopicWorkspace(failing);
    await ws.load();
    await expect(new DeleteTopic(ws).execute({ id: 'a' })).rejects.toThrow('disk full');
    expect(ws.all).toHaveLength(3);
    expect(ws.canUndo).toBe(false);
  });
});

describe('what was written in reviews', () => {
  const review = (recall: string) => new ReviewTopic(workspace, clock).execute({ id: 'a', rating: 'hard', text: { recall } });
  const past = () => new GetPastReviews(workspace, clock).execute('a');
  const undo = () => new UndoLastChange(workspace).execute();

  test('is saved with the review and listed newest first', async () => {
    expect(past().entries).toEqual([]); // saved before history was kept
    await review('light reactions');
    clock.moment = new Date(2027, 0, 23, 10, 0);
    await review('');
    expect(past()).toEqual({
      topicId: 'a', name: 'Photosynthesis', subjectColor: null, today: '2027-01-23',
      entries: [
        { index: 1, date: '2027-01-23', result: 'hard', recall: null, note: null, questions: null },
        { index: 0, date: '2027-01-20', result: 'hard', recall: 'light reactions', note: null, questions: null },
      ],
    });
    const listed = new ListTopics(workspace, clock).execute().later.find((t) => t.id === 'a');
    expect(listed?.lastRecall).toEqual({ date: '2027-01-20', text: 'light reactions' });
  });

  test('undoing the review removes it and hands the text back', async () => {
    await review('light reactions');
    expect(await undo()).toEqual({ kind: 'undone', review: { topicId: 'a', recall: 'light reactions', note: null } });
    expect(repo.saved).toEqual(seed);
    await review('');
    expect(await undo()).toEqual({ kind: 'undone', review: { topicId: 'a', recall: null, note: null } });
  });

  test('can be deleted on its own, and undo brings it back', async () => {
    await review('light reactions');
    const before = repo.saved;
    expect(await new DeleteRecall(workspace).execute({ id: 'a', index: 0 }))
      .toEqual({ kind: 'recall-deleted', name: 'Photosynthesis' });
    expect(repo.saved.find((t) => t.id === 'a')).toMatchObject({ due: '2027-01-23', history: [{ date: '2027-01-20', result: 'hard' }] });
    expect(past().entries[0]).toMatchObject({ recall: null });
    expect(await undo()).toEqual({ kind: 'undone', review: null });
    expect(repo.saved).toEqual(before);
  });

  test('too long is refused and saves nothing', async () => {
    await expect(review('x'.repeat(5001))).rejects.toThrow(/at most 5000/);
    expect(repo.saves).toBe(0);
  });
});

describe('the note on what to work on', () => {
  const workOn = () => {
    const list = new ListTopics(workspace, clock).execute();
    return [...list.due, ...list.later].find((t) => t.id === 'a')?.workOn;
  };
  const undo = () => new UndoLastChange(workspace).execute();

  test('shows on the topic until the next review, and undo hands it back', async () => {
    const review = new ReviewTopic(workspace, clock);
    await review.execute({ id: 'a', rating: 'forgot', text: { note: 'the Calvin cycle' } });
    expect(workOn()).toBe('the Calvin cycle');
    await review.execute({ id: 'a', rating: 'good' });
    expect(workOn()).toBeNull();
    expect(new GetPastReviews(workspace, clock).execute('a').entries).toMatchObject([{ note: null }, { note: 'the Calvin cycle' }]);
    await undo();
    expect(await undo()).toEqual({ kind: 'undone', review: { topicId: 'a', recall: null, note: 'the Calvin cycle' } });
    expect(repo.saved).toEqual(seed);
  });

  test('can be set and removed on a past review, each undoable', async () => {
    await new ReviewTopic(workspace, clock).execute({ id: 'a', rating: 'good' });
    const set = (note: string) => new SetReviewNote(workspace).execute({ id: 'a', index: 0, note });
    expect(await set('light reactions')).toEqual({ kind: 'review-note-saved', name: 'Photosynthesis' });
    expect(workOn()).toBe('light reactions');
    expect(await set('')).toEqual({ kind: 'review-note-removed', name: 'Photosynthesis' });
    expect(workOn()).toBeNull();
    expect(await undo()).toEqual({ kind: 'undone', review: null });
    expect(workOn()).toBe('light reactions');
  });
});

describe('GetCalendarMonth', () => {
  const entriesOn = (cal: ReturnType<GetCalendarMonth['execute']>, date: string) =>
    cal.days.find((day) => day.date === date)?.entries.map((e) => `${e.name}:${e.kind}`);

  test('shows today\'s month with reviews done in colour and reviews coming up', async () => {
    const review = new ReviewTopic(workspace, clock);
    await review.execute({ id: 'a', rating: 'hard' });
    const cal = new GetCalendarMonth(workspace, clock).execute();
    expect([cal.year, cal.month, cal.today, cal.days.length]).toEqual([2027, 1, '2027-01-20', 31]);
    expect(cal.days[0]).toMatchObject({ date: '2027-01-01', day: 1, weekday: 5, isToday: false });
    expect(cal.days[19]?.isToday).toBe(true);
    // Photosynthesis was rated Hard today and is due again in 3 days.
    expect(entriesOn(cal, '2027-01-20')).toEqual(['Photosynthesis:hard']);
    expect(entriesOn(cal, '2027-01-22')).toEqual(['Enzymes:due']);
    expect(entriesOn(cal, '2027-01-23')).toEqual(['Photosynthesis:due']);
    // Mitosis is due in March.
    expect(cal.days.flatMap((day) => day.entries).some((e) => e.name === 'Mitosis')).toBe(false);
  });

  test('late reviews show on today, not on the day they were due', () => {
    clock.moment = new Date(2027, 0, 24, 10, 0);
    const cal = new GetCalendarMonth(workspace, clock).execute();
    const today = cal.days.find((day) => day.isToday)!;
    expect(today.entries.map((e) => `${e.name}:${e.kind}`)).toEqual(['Enzymes:due', 'Photosynthesis:due']);
    expect(entriesOn(cal, '2027-01-20')).toEqual([]);
  });

  test('other months show only what falls in them; undo removes a review from history', async () => {
    await new ReviewTopic(workspace, clock).execute({ id: 'c', rating: 'good' }); // next due Jan 23
    const feb = new GetCalendarMonth(workspace, clock).execute({ year: 2027, month: 2 });
    expect(feb.days).toHaveLength(28);
    expect(feb.days.flatMap((day) => day.entries)).toEqual([]);
    const dec = new GetCalendarMonth(workspace, clock).execute({ year: 2026, month: 12 });
    expect(dec.days.flatMap((day) => day.entries)).toEqual([]);

    expect(entriesOn(new GetCalendarMonth(workspace, clock).execute(), '2027-01-20')).toEqual(['Enzymes:good', 'Photosynthesis:due']);
    await new UndoLastChange(workspace).execute();
    expect(entriesOn(new GetCalendarMonth(workspace, clock).execute(), '2027-01-20')).toEqual(['Photosynthesis:due']);
  });
});

describe('unreadable data', () => {
  test('is reported, and every change is refused', async () => {
    const broken = new MemoryTopicRepository([], new TopicsUnreadableError('C:/x/topics.json', 'Unexpected end'));
    const ws = new TopicWorkspace(broken);
    expect(await new LoadTopics(ws).execute()).toEqual({ ok: false, location: 'C:/x/topics.json', reason: 'Unexpected end' });
    await expect(new AddTopic(ws, clock, new CountingIds()).execute({ name: 'A', studied: d('2027-01-20') }))
      .rejects.toBeInstanceOf(ReadOnlyError);
    await expect(new UndoLastChange(ws).execute()).rejects.toBeInstanceOf(ReadOnlyError);
    expect(broken.saves).toBe(0);
  });
});

describe('CheckDailyReminder', () => {
  test('notifies once a day from 9:00 when something is due', async () => {
    const settings = new MemorySettingsRepository();
    const notifier = new MemoryNotifier();
    const check = new CheckDailyReminder(workspace, settings, notifier, clock);

    clock.moment = new Date(2027, 0, 20, 8, 59);
    expect(await check.execute()).toBe(false);

    clock.moment = new Date(2027, 0, 20, 9, 0);
    expect(await check.execute()).toBe(true);
    expect(notifier.sent).toEqual([{ title: 'Relearn', body: '1 topic is due for review.' }]);
    expect((await settings.load()).lastNotified).toBe('2027-01-20');

    clock.moment = new Date(2027, 0, 20, 18, 0);
    expect(await check.execute()).toBe(false);
    expect(notifier.sent).toHaveLength(1);
  });

  test('uses the chosen reminder time on the local clock', async () => {
    const settings = new MemorySettingsRepository({ ...DEFAULT_SETTINGS, reminderTime: parseTimeOfDay('18:30') });
    const notifier = new MemoryNotifier();
    const check = new CheckDailyReminder(workspace, settings, notifier, clock);
    clock.moment = new Date(2027, 0, 20, 18, 29);
    expect(await check.execute()).toBe(false);
    clock.moment = new Date(2027, 0, 20, 18, 30);
    expect(await check.execute()).toBe(true);
  });

  test('a new time applies today if today\'s reminder has not been shown', async () => {
    const settings = new MemorySettingsRepository();
    const notifier = new MemoryNotifier();
    const check = new CheckDailyReminder(workspace, settings, notifier, clock);
    clock.moment = new Date(2027, 0, 20, 7, 15);
    expect(await check.execute()).toBe(false);
    await new SetReminderTime(settings).execute({ time: parseTimeOfDay('07:00') });
    expect(await check.execute()).toBe(true);
    await new SetReminderTime(settings).execute({ time: parseTimeOfDay('06:00') });
    expect(await check.execute()).toBe(false);
    expect(notifier.sent).toHaveLength(1);
  });

  test('stays quiet while reminders are off, and can remind today once turned on', async () => {
    const settings = new MemorySettingsRepository({ ...DEFAULT_SETTINGS, remindersOn: false });
    const notifier = new MemoryNotifier();
    const check = new CheckDailyReminder(workspace, settings, notifier, clock);
    clock.moment = new Date(2027, 0, 20, 10, 0);
    expect(await check.execute()).toBe(false);
    expect((await settings.load()).lastNotified).toBeNull();
    await new SetRemindersOn(settings).execute({ enabled: true });
    expect(await check.execute()).toBe(true);
  });

  test('stays quiet when nothing is due', async () => {
    const notifier = new MemoryNotifier();
    clock.moment = new Date(2027, 0, 18, 12, 0);
    expect(await new CheckDailyReminder(workspace, new MemorySettingsRepository(), notifier, clock).execute()).toBe(false);
    expect(notifier.sent).toHaveLength(0);
  });
});

describe('settings', () => {
  test('open at sign-in is applied only where available', async () => {
    const settings = new MemorySettingsRepository();
    const unavailable = new MemoryAutostart(false);
    expect(await new GetSettings(settings, unavailable).execute()).toEqual({
      openAtLogin: true, openAtLoginProblem: null, canChangeOpenAtLogin: false, remindersOn: true, reminderTime: '09:00', theme: 'system',
      weekStartsOn: 1,
    });
    await new SetOpenAtLogin(settings, unavailable).execute({ enabled: false });
    expect(unavailable.current).toBe('off');
    expect((await settings.load()).openAtLogin).toBe(false);

    await new SetReminderTime(settings).execute({ time: parseTimeOfDay('20:15') });
    expect((await new GetSettings(settings, unavailable).execute()).reminderTime).toBe('20:15');

    const available = new MemoryAutostart(true, 'on');
    await new ApplyStartupSettings(settings, available, new MemoryWindowTheme()).execute();
    expect(available.current).toBe('off');
  });

  test('at launch, a missing sign-in entry is put back', async () => {
    const settings = new MemorySettingsRepository();
    const autostart = new MemoryAutostart(true, 'off');
    await new ApplyStartupSettings(settings, autostart, new MemoryWindowTheme()).execute();
    expect(autostart.current).toBe('on');
    expect(await new GetSettings(settings, autostart).execute()).toMatchObject({ openAtLogin: true, openAtLoginProblem: null });
  });

  test('turned off in the system settings stays off until the user turns it on in Relearn', async () => {
    const settings = new MemorySettingsRepository();
    const autostart = new MemoryAutostart(true, 'blocked');
    await new ApplyStartupSettings(settings, autostart, new MemoryWindowTheme()).execute();
    expect(autostart.current).toBe('blocked');
    expect(await new GetSettings(settings, autostart).execute()).toMatchObject({ openAtLogin: false, openAtLoginProblem: 'blocked' });
    await new SetOpenAtLogin(settings, autostart).execute({ enabled: true });
    expect(autostart.current).toBe('on');
  });

  test('if the system does not take the entry, the user is told and the other settings still load', async () => {
    const settings = new MemorySettingsRepository();
    const autostart = new MemoryAutostart(true, 'off');
    autostart.setEnabled = async () => {};
    await expect(new SetOpenAtLogin(settings, autostart).execute({ enabled: true })).rejects.toThrow("couldn't be set");
    await expect(new ApplyStartupSettings(settings, autostart, new MemoryWindowTheme()).execute()).rejects.toThrow();
    autostart.state = async () => { throw new Error('registry refused'); };
    expect(await new GetSettings(settings, autostart).execute())
      .toMatchObject({ openAtLogin: false, openAtLoginProblem: 'failed', theme: 'system' });
  });

  test('the theme is saved and applied to the window, now and at launch', async () => {
    const settings = new MemorySettingsRepository();
    const window = new MemoryWindowTheme();
    await new SetTheme(settings, window).execute({ theme: 'dark' });
    expect(window.applied).toBe('dark');
    expect((await new GetSettings(settings, new MemoryAutostart()).execute()).theme).toBe('dark');

    const atLaunch = new MemoryWindowTheme();
    await new ApplyStartupSettings(settings, new MemoryAutostart(false), atLaunch).execute();
    expect(atLaunch.applied).toBe('dark');
  });

  test('a failing autostart does not stop the theme being applied at launch', async () => {
    const failing = new MemoryAutostart(true);
    failing.setEnabled = async () => { throw new Error('registry refused'); };
    const window = new MemoryWindowTheme();
    const settings = new MemorySettingsRepository({ ...DEFAULT_SETTINGS, theme: 'light' });
    await expect(new ApplyStartupSettings(settings, failing, window).execute()).rejects.toThrow('registry refused');
    expect(window.applied).toBe('light');
  });

  test('the week starts on Monday until another day is chosen', async () => {
    const settings = new MemorySettingsRepository();
    const get = new GetSettings(settings, new MemoryAutostart());
    expect((await get.execute()).weekStartsOn).toBe(1);
    await new SetWeekStart(settings).execute({ day: 0 });
    expect(await get.execute()).toMatchObject({ weekStartsOn: 0, theme: 'system' });
  });

  test('about shows the version and data folder', async () => {
    const info = new MemoryAppInfo({ version: '0.2.0', dataFolder: 'C:/Data/Relearn' });
    expect(await new GetAbout(info).execute()).toEqual({ version: '0.2.0', dataFolder: 'C:/Data/Relearn' });
  });
});

describe('subjects', () => {
  const set = (id: string, subject: string) => new SetTopicSubject(workspace).execute({ id, subject });
  const list = (input: Parameters<ListTopics['execute']>[0] = {}) => new ListTopics(workspace, clock).execute(input);
  const shown = (input: Parameters<ListTopics['execute']>[0]) => {
    const { due, later } = list(input);
    return [...due, ...later].map((t) => t.id);
  };
  const saved = async (id: string) => (await repo.load()).find((t) => t.id === id);

  test('setting, changing, removing and undoing are saved, and the schedule stays', async () => {
    expect(await set('a', ' Biology ')).toEqual({ kind: 'subject-set', name: 'Photosynthesis', subject: 'Biology' });
    expect(await saved('a')).toEqual({ ...seed[0], subject: 'Biology', subjectColor: 'blue' });
    await set('a', 'Botany');
    expect(await set('a', '')).toEqual({ kind: 'subject-set', name: 'Photosynthesis', subject: null });
    expect(await saved('a')).toEqual(seed[0]);
    await new UndoLastChange(workspace).execute();
    expect((await saved('a'))?.subject).toBe('Botany');
  });

  test('a topic can be added with one, written as it already is', async () => {
    await set('a', 'Biology');
    await new AddTopic(workspace, clock, new CountingIds()).execute({ name: 'Osmosis', studied: d('2027-01-20'), subject: 'biology' });
    expect((await saved('id1'))?.subject).toBe('Biology');
    expect(list().subjects).toEqual([{ name: 'Biology', color: 'blue' }]);
  });

  test('the filter works alone, with search and for a day', async () => {
    await set('a', 'Biology');
    await set('b', 'Biology');
    expect(list()).toMatchObject({ subjects: [{ name: 'Biology', color: 'blue' }], someWithoutSubject: true, subjectFilter: null, total: 3 });
    const biology = { name: 'Biology' };
    expect(shown({ subject: biology })).toEqual(['a', 'b']);
    expect(shown({ subject: { name: null } })).toEqual(['c']);
    expect(shown({ subject: biology, query: 'mito' })).toEqual(['b']);
    expect(shown({ subject: biology, query: 'enzymes' })).toEqual([]);
    expect(shown({ subject: biology, on: d('2027-01-20') })).toEqual(['a']);
    expect(shown({ subject: { name: null }, on: d('2027-01-20') })).toEqual([]);
  });

  test('when its last topic leaves, everything is shown', async () => {
    await set('a', 'Biology');
    await set('a', 'Botany');
    const all = list({ subject: { name: 'Biology' } });
    expect(all).toMatchObject({ subjectFilter: null, subjects: [{ name: 'Botany', color: 'blue' }] });
    expect(all.due.length + all.later.length).toBe(3);
  });

  test('a new color shows everywhere in the subject, and can be undone', async () => {
    await set('a', 'Biology');
    await set('c', 'Biology');
    const recolor = (id: string, subject: string) => new SetTopicSubject(workspace).execute({ id, subject, color: 'teal' });
    expect(await recolor('a', 'Biology')).toEqual({ kind: 'subject-recolored', subject: 'Biology' });
    const colors = () => new GetCalendarMonth(workspace, clock).execute().days.flatMap((day) => day.entries.map((e) => e.subjectColor));
    expect(colors()).toEqual(['teal', 'teal']);
    expect(list().later.map((t) => t.subjectColor)).toEqual(['teal', null]);
    expect(new GetPastReviews(workspace, clock).execute('a').subjectColor).toBe('teal');
    await new UndoLastChange(workspace).execute();
    expect(colors()).toEqual(['blue', 'blue']);
    expect(await recolor('b', 'Art')).toEqual({ kind: 'subject-set', name: 'Mitosis', subject: 'Art' });
  });

  test('the calendar and the list for logging a review follow it', async () => {
    await set('a', 'Biology');
    const names = (subject: { name: string | null } | null) => new GetCalendarMonth(workspace, clock).execute({ subject })
      .days.flatMap((day) => day.entries.map((e) => e.name));
    expect(names(null)).toEqual(['Photosynthesis', 'Enzymes']);
    expect(names({ name: 'biology' })).toEqual(['Photosynthesis']);
    expect(names({ name: null })).toEqual(['Enzymes']);
    const loggable = new ListLoggableTopics(workspace, clock).execute({ day: d('2027-01-18'), subject: { name: 'Biology' } });
    expect([...loggable.list.due, ...loggable.list.later].map((t) => t.id)).toEqual(['a']);
    expect(loggable.unavailable).toEqual([]);
  });
});

describe('archiving', () => {
  const archive = (id: string, archived = true) => new ArchiveTopic(workspace).execute({ id, archived });
  const archiveSubject = (subject: string, archived = true) => new ArchiveSubject(workspace).execute({ subject, archived });
  const set = (id: string, subject: string) => new SetTopicSubject(workspace).execute({ id, subject });
  const list = (input: Parameters<ListTopics['execute']>[0] = {}) => new ListTopics(workspace, clock).execute(input);
  const ids = ({ due, later, archived }: ReturnType<typeof list>) => [due, later, archived].map((part) => part.map((t) => t.id));
  const undo = () => new UndoLastChange(workspace).execute();

  test('an archived topic leaves the lists, is found by search, and comes back as it was', async () => {
    expect(await archive('a')).toEqual({ kind: 'archived', archived: true, name: 'Photosynthesis', due: '2027-01-20' });
    expect(ids(list())).toEqual([[], ['c', 'b'], ['a']]);
    expect(list().total).toBe(3);
    expect(ids(list({ query: 'photo' }))).toEqual([[], [], ['a']]);
    expect((await repo.load())[0]).toEqual({ ...seed[0], archived: true });
    // Its date passes meanwhile: due now once restored.
    clock.moment = new Date(2027, 1, 20, 10);
    await archive('a', false);
    expect((await repo.load())[0]).toEqual(seed[0]);
    expect(list().due.map((t) => t.id)).toContain('a');
    await undo();
    expect(list().archived.map((t) => t.id)).toEqual(['a']);
    await undo();
    expect(list().archived).toEqual([]);
  });

  test('it does not count for the reminder', async () => {
    const notifier = new MemoryNotifier();
    const settings = new MemorySettingsRepository({ ...DEFAULT_SETTINGS, reminderTime: parseTimeOfDay('09:00') });
    await archive('a');
    expect(await new CheckDailyReminder(workspace, settings, notifier, clock).execute()).toBe(false);
    await archive('a', false);
    expect(await new CheckDailyReminder(workspace, settings, notifier, clock).execute()).toBe(true);
  });

  test('the calendar keeps what was done, without the coming review', async () => {
    await new ReviewTopic(workspace, clock).execute({ id: 'a', rating: 'good' });
    await archive('a');
    const kinds = new GetCalendarMonth(workspace, clock).execute().days
      .flatMap((day) => day.entries.filter((e) => e.topicId === 'a').map((e) => e.kind));
    expect(kinds).toEqual(['good']);
    expect(ids(list({ on: d('2027-01-20') }))).toEqual([[], [], ['a']]);
    expect(ids(list({ on: d('2027-01-27') }))).toEqual([[], [], []]);
  });

  test('its schedule cannot change until it is restored, but it can be edited and deleted', async () => {
    await archive('a');
    const refused = 'Restore it first';
    await expect(new ReviewTopic(workspace, clock).execute({ id: 'a', rating: 'good' })).rejects.toThrow(refused);
    await expect(new LogPastReview(workspace, clock).execute({ id: 'a', rating: 'good', day: d('2027-01-18') })).rejects.toThrow(refused);
    await expect(new SetNextDate(workspace, clock).execute({ id: 'a', date: d('2027-01-25') })).rejects.toThrow(refused);
    const loggable = new ListLoggableTopics(workspace, clock).execute({ day: d('2027-01-19') });
    expect([...ids(loggable.list).flat(), ...loggable.unavailable.map((t) => t.topicId)]).not.toContain('a');
    await new SetTopicNotes(workspace).execute({ id: 'a', notes: 'Ch. 3' });
    expect(list().archived[0]).toMatchObject({ notes: 'Ch. 3', section: 'archived' });
    await new DeleteTopic(workspace).execute({ id: 'a' });
    expect(list().archived).toEqual([]);
  });

  test('a whole subject is one change, both ways', async () => {
    await set('a', 'Biology');
    await set('c', 'Biology');
    await set('b', 'History');
    expect(await archiveSubject('biology')).toEqual({ kind: 'subject-archived', archived: true, subject: 'Biology', count: 2 });
    // Nothing of it is left to show, so the filter goes too.
    const all = list({ subject: { name: 'Biology' } });
    expect(ids(all)).toEqual([[], ['b'], ['c', 'a']]);
    expect(all).toMatchObject({
      subjects: [{ name: 'History', color: 'orange' }], subjectFilter: null, usesSubjects: true, someWithoutSubject: false,
      archivedSubjects: [{ name: 'Biology', color: 'blue', count: 2 }],
    });
    await expect(archiveSubject('Biology')).rejects.toThrow('nothing to archive');
    await undo();
    expect(list().archived).toEqual([]);
    await archive('a');
    expect(await archiveSubject('Biology')).toMatchObject({ count: 1 });
    expect(await archiveSubject('Biology', false)).toEqual({ kind: 'subject-archived', archived: false, subject: 'Biology', count: 2 });
    expect(ids(list({ subject: { name: 'Biology' } }))).toEqual([['a'], ['c'], []]);
  });

  test('a new subject avoids the colors being shown before those of archived ones', async () => {
    await set('a', 'Biology');
    await set('b', 'History');
    await archive('a');
    await set('c', 'Art');
    expect(list().subjects.map((s) => s.color)).toEqual(['green', 'orange']);
  });
});
