import type { LocalDate } from '../../domain/localDate';
import { createTopic } from '../../domain/topic';
import type { ChangeDto } from '../dto';
import type { Clock, IdGenerator } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';

export interface AddTopicInput {
  readonly name: string;
  readonly studied: LocalDate;
}

export class AddTopic {
  constructor(
    private readonly workspace: TopicWorkspace,
    private readonly clock: Clock,
    private readonly ids: IdGenerator,
  ) {}

  execute({ name, studied }: AddTopicInput): Promise<ChangeDto> {
    return this.workspace.mutate((topics) => {
      const id = this.ids.next(new Set(topics.map((t) => t.id)));
      const topic = createTopic(id, name, studied, this.clock.today());
      return { topics: [...topics, topic], result: { kind: 'added', name: topic.name, due: topic.due! } };
    });
  }
}
