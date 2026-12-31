import type { ChangeDto } from '../dto';
import type { TopicWorkspace } from '../topicWorkspace';

export class UndoLastChange {
  constructor(private readonly workspace: TopicWorkspace) {}

  /** Returns null when there was nothing to undo. */
  async execute(): Promise<ChangeDto | null> {
    return (await this.workspace.undo()) ? { kind: 'undone' } : null;
  }
}
