import { beforeEach, describe, expect, test } from 'vitest';
import { ImportFileError, TopicsUnreadableError } from '../../src/application/errors';
import type { Clock, TopicRepository } from '../../src/application/ports';
import { TopicWorkspace } from '../../src/application/topicWorkspace';
import { ExportTopics } from '../../src/application/usecases/exportTopics';
import { ChooseImportFile, ImportTopics } from '../../src/application/usecases/importTopics';
import { parseLocalDate as d } from '../../src/domain/localDate';
import type { Topic } from '../../src/domain/topic';
import { MemoryTopicFiles, MemoryTopicRepository } from '../../src/infrastructure/memory/memoryAdapters';
import { TransferController } from '../../src/interface/controllers/transferController';

const clock: Clock = { now: () => new Date(2027, 0, 20, 10), today: () => d('2027-01-20') };
const topic = (id: string, name: string): Topic => ({
  id, name, last: d('2027-01-19'), stage: 0, due: d('2027-01-20'), notes: `about ${name}`, subject: 'Biology', subjectColor: 'teal',
  history: [{ date: d('2027-01-18'), result: 'studied' }, { date: d('2027-01-19'), result: 'forgot', recall: `${name}?`, note: 'all of it' }],
});
const mine = [topic('a', 'Enzymes'), topic('b', 'Mitosis')];
const file = [{ ...topic('b', 'Mitosis from the file'), stage: 3 as const }, { ...topic('c', 'Osmosis'), archived: true }];

let repo: MemoryTopicRepository;
let workspace: TopicWorkspace;
let files: MemoryTopicFiles;
let transfer: TransferController;

function build(repository: TopicRepository, topicFiles: MemoryTopicFiles) {
  workspace = new TopicWorkspace(repository);
  files = topicFiles;
  transfer = new TransferController({
    export: new ExportTopics(workspace, files, clock),
    chooseFile: new ChooseImportFile(workspace, files),
    import: new ImportTopics(workspace),
  });
  return workspace.load();
}

beforeEach(async () => {
  repo = new MemoryTopicRepository(mine);
  await build(repo, new MemoryTopicFiles({ fileName: 'backup.json', topics: file }));
});

describe('export', () => {
  test('saves every topic whole, under a dated name', async () => {
    expect(await transfer.export()).toEqual({ fileName: 'relearn-topics-2027-01-20.json', count: 2 });
    expect(files.exported?.topics).toEqual(mine);
  });

  test('cancelling saves nothing', async () => {
    await build(repo, new MemoryTopicFiles(null, true));
    expect(await transfer.export()).toBeNull();
  });
});

describe('import', () => {
  test('choosing a file only describes it', async () => {
    expect(await transfer.chooseImport()).toEqual({ fileName: 'backup.json', total: 2, newCount: 1, currentCount: 2 });
    expect(workspace.all).toEqual(mine);
    expect(repo.saved).toEqual(mine);
  });

  test('add brings in new topics and leaves the user\'s own unchanged', async () => {
    await transfer.chooseImport();
    expect(await transfer.confirmImport('add')).toEqual({ kind: 'imported', mode: 'add', count: 1 });
    expect(repo.saved).toEqual([...mine, file[1]]);
  });

  test('replace swaps the whole list, and one undo brings it back', async () => {
    await transfer.chooseImport();
    expect(await transfer.confirmImport('replace')).toEqual({ kind: 'imported', mode: 'replace', count: 2 });
    expect(repo.saved).toEqual(file);
    await workspace.undo();
    expect(repo.saved).toEqual(mine);
  });

  test('an export imported into an empty app restores everything', async () => {
    await transfer.export();
    const empty = new MemoryTopicRepository([]);
    await build(empty, new MemoryTopicFiles({ fileName: 'x.json', topics: files.exported!.topics }));
    await transfer.chooseImport();
    await transfer.confirmImport('add');
    expect(empty.saved).toEqual(mine);
  });

  test('cancelling or a bad file forgets the earlier choice and changes nothing', async () => {
    await transfer.chooseImport();
    files.picked = null;
    expect(await transfer.chooseImport()).toBeNull();
    await expect(transfer.confirmImport('replace')).rejects.toThrow(/Choose a file/);

    files.picked = { fileName: 'backup.json', topics: file };
    await transfer.chooseImport();
    files.open = async () => { throw new ImportFileError('bad.json is not a Relearn topics file.'); };
    await expect(transfer.chooseImport()).rejects.toThrow('bad.json is not a Relearn topics file.');
    await expect(transfer.confirmImport('replace')).rejects.toThrow(/Choose a file/);
    expect(repo.saved).toEqual(mine);
  });

  test('a file without topics is refused, so replace can\'t empty the list', async () => {
    files.picked = { fileName: 'empty.json', topics: [] };
    await expect(transfer.chooseImport()).rejects.toThrow('empty.json has no topics in it.');
  });
});

test('unreadable topics are neither exported as an empty list nor imported over', async () => {
  const unreadable: TopicRepository = {
    load: async () => { throw new TopicsUnreadableError('topics.json', 'broken'); },
    save: async () => { throw new Error('must not save'); },
  };
  await build(unreadable, new MemoryTopicFiles({ fileName: 'backup.json', topics: file }));
  await expect(transfer.export()).rejects.toThrow(/could not be read/);
  expect(files.exported).toBeNull();
  await expect(transfer.chooseImport()).rejects.toThrow(/could not be read/);
});
