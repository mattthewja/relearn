// Files saved by released versions must keep loading. Don't edit the fixtures
// to make this pass: change the loading code instead.
import { beforeEach, expect, test, vi } from 'vitest';
import { studyInReview } from '../../src/domain/questions';
import { TauriSettingsRepository } from '../../src/infrastructure/tauri/tauriSettingsRepository';
import { TauriTopicRepository } from '../../src/infrastructure/tauri/tauriTopicRepository';
import settings020 from '../fixtures/0.2.0/settings.json?raw';
import settings040 from '../fixtures/0.4.0/settings.json?raw';
import topics020 from '../fixtures/0.2.0/topics.json?raw';
import topics040 from '../fixtures/0.4.0/topics.json?raw';
import topics060 from '../fixtures/0.6.0/topics.json?raw';
import topics070 from '../fixtures/0.7.0/topics.json?raw';

const disk = vi.hoisted(() => new Map<string, string>());
vi.mock('../../src/infrastructure/tauri/dataFiles', () => ({
  readDataFile: async (name: string) => ({ location: name, contents: disk.get(name) ?? null, error: null }),
  writeDataFile: async (name: string, contents: string) => void disk.set(name, contents),
}));

beforeEach(() => disk.clear());

test('topics saved by 0.2.0 load, and saving them again loses nothing', async () => {
  disk.set('topics.json', topics020);
  const repository = new TauriTopicRepository();
  const topics = await repository.load();
  expect(topics.map((t) => t.name)).toEqual(['Cell respiration', 'Mitosis', 'Enzymes', 'Added in 0.1.0']);
  await repository.save(topics);
  // Mitosis was waiting for the user to pick a date. Now every topic has one.
  const expected = JSON.parse(topics020) as { due: string | null }[];
  expect(expected[1]!.due).toBeNull();
  expected[1]!.due = '2027-03-18';
  expect(JSON.parse(disk.get('topics.json')!)).toEqual(expected);
});

test('topics saved by 0.4.0, with text and notes on reviews, load and save unchanged', async () => {
  disk.set('topics.json', topics040);
  const repository = new TauriTopicRepository();
  const topics = await repository.load();
  expect(topics[0]?.history?.map((e) => e.recall)).toEqual([undefined, 'Glycolysis: glucose → 2 pyruvate\n  net 2 ATP', undefined]);
  expect(topics[0]?.history?.at(-1)?.note).toBe('Where the 2 ATP come from');
  await repository.save(topics);
  expect(JSON.parse(disk.get('topics.json')!)).toEqual(JSON.parse(topics040));
});

test('topics saved by 0.6.0, with subjects and archived topics, load and save unchanged', async () => {
  disk.set('topics.json', topics060);
  const repository = new TauriTopicRepository();
  const topics = await repository.load();
  expect(topics.map((t) => [t.subject, t.subjectColor, t.archived])).toEqual([
    ['Biology', 'blue', undefined], ['Biology', 'blue', true], ['History', 'orange', true], [undefined, undefined, undefined],
  ]);
  await repository.save(topics);
  expect(JSON.parse(disk.get('topics.json')!)).toEqual(JSON.parse(topics060));
});

test('topics saved by 0.7.0, with questions and how they went, load and save unchanged', async () => {
  disk.set('topics.json', topics070);
  const repository = new TauriTopicRepository();
  const topics = await repository.load();
  expect(topics.map((t) => [t.questions?.length, t.studies?.length])).toEqual([[2, 2], [1, undefined], [undefined, undefined]]);
  expect(studyInReview(topics[0]!, 2)).toBe(topics[0]!.studies![1]);
  await repository.save(topics);
  expect(JSON.parse(disk.get('topics.json')!)).toEqual(JSON.parse(topics070));
});

test('settings saved by 0.2.0 load with every choice kept', async () => {
  disk.set('settings.json', settings020);
  expect(await new TauriSettingsRepository().load()).toEqual({
    openAtLogin: false, remindersOn: false, reminderTime: '18:30', theme: 'dark', weekStartsOn: 1, lastNotified: '2027-01-19',
  });
});

test('settings from 0.1.0 load, with defaults for what it did not have', async () => {
  disk.set('settings.json', '{"openAtLogin":false,"lastNotified":"2026-12-30"}');
  expect(await new TauriSettingsRepository().load()).toEqual({
    openAtLogin: false, remindersOn: true, reminderTime: '09:00', theme: 'system', weekStartsOn: 1, lastNotified: '2026-12-30',
  });
});

test('settings saved by 0.4.0 load and save unchanged, and a bad week start falls back to Monday', async () => {
  disk.set('settings.json', settings040);
  const repository = new TauriSettingsRepository();
  const settings = await repository.load();
  expect(settings).toEqual(JSON.parse(settings040));
  await repository.save(settings);
  expect(JSON.parse(disk.get('settings.json')!)).toEqual(JSON.parse(settings040));
  for (const bad of ['7', '-1', '1.5', '"monday"', 'null']) {
    disk.set('settings.json', `{"theme":"dark","weekStartsOn":${bad}}`);
    expect(await repository.load()).toMatchObject({ theme: 'dark', weekStartsOn: 1 });
  }
});
