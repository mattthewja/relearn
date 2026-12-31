import { topicsNotIn, type Topic } from '../../domain/topic';
import type { ChangeDto, ImportMode, ImportPreviewDto } from '../dto';
import { ImportFileError } from '../errors';
import type { TopicFiles } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';

export interface ImportCandidate {
  readonly topics: readonly Topic[];
  readonly preview: ImportPreviewDto;
}

/** Let the user pick a file, check it, and work out what importing it would do. Changes nothing. */
export class ChooseImportFile {
  constructor(private readonly workspace: TopicWorkspace, private readonly files: TopicFiles) {}

  /** Returns null if the user cancelled. */
  async execute(): Promise<ImportCandidate | null> {
    this.workspace.requireReady();
    const picked = await this.files.open();
    if (!picked) return null;
    const { fileName, topics } = picked;
    if (topics.length === 0) throw new ImportFileError(`${fileName} has no topics in it.`);
    const current = this.workspace.all;
    return {
      topics,
      preview: {
        fileName, total: topics.length, newCount: topicsNotIn(current, topics).length, currentCount: current.length,
      },
    };
  }
}

export interface ImportTopicsInput {
  readonly topics: readonly Topic[];
  readonly mode: ImportMode;
}

/** One change, so Undo reverses the whole import. */
export class ImportTopics {
  constructor(private readonly workspace: TopicWorkspace) {}

  execute({ topics: incoming, mode }: ImportTopicsInput): Promise<ChangeDto> {
    return this.workspace.mutate((current) => {
      const added = mode === 'replace' ? incoming : topicsNotIn(current, incoming);
      return {
        topics: mode === 'replace' ? incoming : [...current, ...added],
        result: { kind: 'imported', mode, count: added.length },
      };
    });
  }
}
