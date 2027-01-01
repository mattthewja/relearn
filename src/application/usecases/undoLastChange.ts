import type { ChangeDto } from '../dto';
import type { TopicWorkspace } from '../topicWorkspace';

export class UndoLastChange {
  constructor(private readonly workspace: TopicWorkspace) {}

  /** Returns null when there was nothing to undo. */
  async execute(): Promise<ChangeDto | null> {
    const undone = await this.workspace.undo();
    if (!undone) return null;
    const reopened = undone.kind === 'reviewed' && undone.recall !== null
      ? { topicId: undone.topicId, recall: undone.recall } : null;
    return { kind: 'undone', reopened };
  }
}
