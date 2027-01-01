import type { ChangeDto } from '../dto';
import type { TopicWorkspace } from '../topicWorkspace';

export class UndoLastChange {
  constructor(private readonly workspace: TopicWorkspace) {}

  /** Returns null when there was nothing to undo. */
  async execute(): Promise<ChangeDto | null> {
    const undone = await this.workspace.undo();
    if (!undone) return null;
    const review = undone.kind === 'reviewed'
      ? {
        topicId: undone.topicId, recall: undone.recall, note: undone.note,
        ...(undone.loggedOn === undefined ? {} : { loggedOn: undone.loggedOn }),
      } : null;
    return { kind: 'undone', review };
  }
}
