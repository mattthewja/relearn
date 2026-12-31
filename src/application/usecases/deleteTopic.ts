import type { TopicId } from '../../domain/topic';
import type { ChangeDto } from '../dto';
import type { TopicWorkspace } from '../topicWorkspace';

export class DeleteTopic {
  constructor(private readonly workspace: TopicWorkspace) {}

  execute({ id }: { readonly id: TopicId }): Promise<ChangeDto> {
    return this.workspace.mutate((topics) => {
      const topic = this.workspace.find(id);
      return { topics: topics.filter((t) => t.id !== id), result: { kind: 'deleted', name: topic.name } };
    });
  }
}
