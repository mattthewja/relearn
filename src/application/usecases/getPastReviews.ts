import { colorFinder } from '../../domain/subject';
import type { TopicId } from '../../domain/topic';
import type { PastReviewsDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';

/** What was done on a topic, newest first, with what the user wrote each time. */
export class GetPastReviews {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute(id: TopicId): PastReviewsDto {
    const topic = this.workspace.find(id);
    const entries = (topic.history ?? [])
      .map(({ date, result, recall, note }, index) => ({ index, date, result, recall: recall ?? null, note: note ?? null }))
      .reverse();
    return { topicId: topic.id, name: topic.name, subjectColor: colorFinder(this.workspace.all)(topic), today: this.clock.today(), entries };
  }
}
