import { renameTopic, type TopicId } from '../../domain/topic';
import type { ChangeDto } from '../dto';
import type { TopicWorkspace } from '../topicWorkspace';
import { replaceTopic } from './shared';

export interface RenameTopicInput {
  readonly id: TopicId;
  readonly name: string;
}

export class RenameTopic {
  constructor(private readonly workspace: TopicWorkspace) {}

  execute({ id, name }: RenameTopicInput): Promise<ChangeDto> {
    return this.workspace.mutate((topics) => {
      const updated = renameTopic(this.workspace.find(id), name);
      return { topics: replaceTopic(topics, updated), result: { kind: 'renamed', name: updated.name } };
    });
  }
}
