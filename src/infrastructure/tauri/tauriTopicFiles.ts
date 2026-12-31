import { invoke } from '@tauri-apps/api/core';
import { ImportFileError } from '../../application/errors';
import type { PickedTopics, TopicFiles } from '../../application/ports';
import { validateTopics, type Topic } from '../../domain/topic';

/**
 * Files picked in the system's save and open dialogs, in the same format as
 * topics.json, so a copy of that file can be imported too. Rust opens the
 * dialogs: the page never chooses a path itself.
 */
export class TauriTopicFiles implements TopicFiles {
  save(topics: readonly Topic[], suggestedName: string): Promise<string | null> {
    return invoke<string | null>('export_file', { suggestedName, contents: JSON.stringify(topics, null, 2) });
  }

  async open(): Promise<PickedTopics | null> {
    const file = await invoke<{ name: string; contents: string } | null>('import_file');
    if (!file) return null;
    let data: unknown;
    try {
      data = JSON.parse(file.contents);
    } catch {
      throw new ImportFileError(`${file.name} is not a Relearn topics file.`);
    }
    try {
      return { fileName: file.name, topics: validateTopics(data) };
    } catch (err) {
      throw new ImportFileError(`${file.name} can't be imported. ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}
