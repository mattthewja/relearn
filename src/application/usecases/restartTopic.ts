import { restartTopic, type TopicId } from '../../domain/topic';
import type { ChangeDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';
import { replaceTopic } from './shared';

export class RestartTopic {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute({ id }: { readonly id: TopicId }): Promise<ChangeDto> {
    return this.workspace.mutate((topics) => {
      const updated = restartTopic(this.workspace.find(id), this.clock.today());
      return { topics: replaceTopic(topics, updated), result: { kind: 'restarted', name: updated.name, due: updated.due! } };
    });
  }
}
