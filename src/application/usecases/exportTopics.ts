import type { ExportResultDto } from '../dto';
import type { Clock, TopicFiles } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';

/** Save a copy of every topic, with notes and history, where the user chooses. */
export class ExportTopics {
  constructor(
    private readonly workspace: TopicWorkspace,
    private readonly files: TopicFiles,
    private readonly clock: Clock,
  ) {}

  /** Returns null if the user cancelled. */
  async execute(): Promise<ExportResultDto | null> {
    this.workspace.requireReady();
    const topics = this.workspace.all;
    const fileName = await this.files.save(topics, `relearn-topics-${this.clock.today()}.json`);
    return fileName === null ? null : { fileName, count: topics.length };
  }
}
