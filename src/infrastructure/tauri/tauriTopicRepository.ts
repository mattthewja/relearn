import { TopicsUnreadableError } from '../../application/errors';
import type { TopicRepository } from '../../application/ports';
import { validateTopics, type Topic } from '../../domain/topic';
import { readDataFile, writeDataFile } from './dataFiles';

/** Topics in topics.json, in the format used since version 0.1. */
export class TauriTopicRepository implements TopicRepository {
  async load(): Promise<Topic[]> {
    const file = await readDataFile('topics.json');
    if (file.error !== null) throw new TopicsUnreadableError(file.location, file.error);
    if (file.contents === null) return [];
    try {
      return validateTopics(JSON.parse(file.contents));
    } catch (err) {
      throw new TopicsUnreadableError(file.location, err instanceof Error ? err.message : String(err));
    }
  }

  save(topics: readonly Topic[]): Promise<void> {
    return writeDataFile('topics.json', JSON.stringify(topics, null, 2));
  }
}
