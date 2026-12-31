import type { LoadResultDto } from '../dto';
import type { TopicWorkspace } from '../topicWorkspace';

/** Read the topics at startup. An unreadable file is kept and reported, and changes are refused. */
export class LoadTopics {
  constructor(private readonly workspace: TopicWorkspace) {}

  async execute(): Promise<LoadResultDto> {
    const state = await this.workspace.load();
    return state.status === 'unreadable'
      ? { ok: false, location: state.location, reason: state.reason }
      : { ok: true };
  }
}
