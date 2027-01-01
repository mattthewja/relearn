import { reviewTopic, type Rating, type TopicId } from '../../domain/topic';
import type { ChangeDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';
import { replaceTopic } from './shared';

export interface ReviewTopicInput {
  readonly id: TopicId;
  readonly rating: Rating;
  /** What the user wrote from memory. Saved with the review unless empty. */
  readonly recall?: string;
}

export class ReviewTopic {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute({ id, rating, recall }: ReviewTopicInput): Promise<ChangeDto> {
    return this.workspace.mutate((topics) => {
      const updated = reviewTopic(this.workspace.find(id), rating, this.clock.today(), recall);
      return {
        topics: replaceTopic(topics, updated),
        result: {
          kind: 'reviewed', topicId: id, name: updated.name, rating, due: updated.due,
          recall: updated.history?.at(-1)?.recall ?? null,
        },
      };
    });
  }
}
