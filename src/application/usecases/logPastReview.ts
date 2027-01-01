import type { LocalDate } from '../../domain/localDate';
import type { Wait } from '../../domain/schedule';
import { logReview, type Rating, type TopicId } from '../../domain/topic';
import type { ChangeDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';
import { replaceTopic } from './shared';

export interface LogPastReviewInput {
  readonly id: TopicId;
  readonly rating: Rating;
  /** The day the review was done. */
  readonly day: LocalDate;
  /** What to work on. */
  readonly note?: string;
  /** When to review next, needed once the fixed steps are done. Counts from `day`. */
  readonly wait?: Wait;
}

/** Record a review the user did on an earlier day, away from Relearn. */
export class LogPastReview {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute({ id, rating, day, note, wait }: LogPastReviewInput): Promise<ChangeDto> {
    return this.workspace.mutate((topics) => {
      const updated = logReview(this.workspace.find(id), rating, day, this.clock.today(), note, wait);
      return {
        topics: replaceTopic(topics, updated),
        result: {
          kind: 'reviewed', topicId: id, name: updated.name, rating, due: updated.due,
          recall: null, note: updated.history?.at(-1)?.note ?? null, loggedOn: day,
        },
      };
    });
  }
}
