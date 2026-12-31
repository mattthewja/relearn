import { setNotes, type TopicId } from '../../domain/topic';
import type { ChangeDto } from '../dto';
import type { TopicWorkspace } from '../topicWorkspace';
import { replaceTopic } from './shared';

export interface SetTopicNotesInput {
  readonly id: TopicId;
  readonly notes: string;
}

export class SetTopicNotes {
  constructor(private readonly workspace: TopicWorkspace) {}

  execute({ id, notes }: SetTopicNotesInput): Promise<ChangeDto> {
    return this.workspace.mutate((topics) => {
      const updated = setNotes(this.workspace.find(id), notes);
      const kind = updated.notes ? 'notes-saved' : 'notes-removed';
      return { topics: replaceTopic(topics, updated), result: { kind, name: updated.name } };
    });
  }
}
