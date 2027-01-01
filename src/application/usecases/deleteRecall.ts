import { removeRecall, type TopicId } from '../../domain/topic';
import type { ChangeDto } from '../dto';
import type { TopicWorkspace } from '../topicWorkspace';
import { replaceTopic } from './shared';

export interface DeleteRecallInput {
  readonly id: TopicId;
  /** The review's place in the topic's history. */
  readonly index: number;
}

/** Delete what was written in one review. Its rating and the schedule stay. */
export class DeleteRecall {
  constructor(private readonly workspace: TopicWorkspace) {}

  execute({ id, index }: DeleteRecallInput): Promise<ChangeDto> {
    return this.workspace.mutate((topics) => {
      const updated = removeRecall(this.workspace.find(id), index);
      return { topics: replaceTopic(topics, updated), result: { kind: 'recall-deleted', name: updated.name } };
    });
  }
}
