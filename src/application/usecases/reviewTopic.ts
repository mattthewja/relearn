import type { Wait } from '../../domain/schedule';
import { reviewTopic, type Rating, type ReviewText, type TopicId } from '../../domain/topic';
import type { ChangeDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';
import { replaceTopic } from './shared';

export interface ReviewTopicInput {
  readonly id: TopicId;
  readonly rating: Rating;
  /** What the user wrote. Saved with the review unless empty. */
  readonly text?: ReviewText;
  /** When to review next, needed once the fixed steps are done. */
  readonly wait?: Wait;
}

export class ReviewTopic {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute({ id, rating, text, wait }: ReviewTopicInput): Promise<ChangeDto> {
    return this.workspace.mutate((topics) => {
      const updated = reviewTopic(this.workspace.find(id), rating, this.clock.today(), text, wait);
      const saved = updated.history?.at(-1);
      return {
        topics: replaceTopic(topics, updated),
        result: {
          kind: 'reviewed', topicId: id, name: updated.name, rating, due: updated.due,
          recall: saved?.recall ?? null, note: saved?.note ?? null,
        },
      };
    });
  }
}
