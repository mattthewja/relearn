import type { LocalDate } from '../../domain/localDate';
import { logProblem } from '../../domain/topic';
import { toTopicDto, type LoggableTopicsDto, type TopicDto, type UnavailableTopicDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';
import { inLists, nameMatches } from './listTopics';

export interface ListLoggableTopicsInput {
  /** The day the review was done. */
  readonly day: LocalDate;
  readonly query?: string;
}

/** The topics a review on `day` can be logged for, in the usual lists, and why the others can't be chosen. */
export class ListLoggableTopics {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute({ day, query = '' }: ListLoggableTopicsInput): LoggableTopicsDto {
    const today = this.clock.today();
    const available: TopicDto[] = [];
    const unavailable: UnavailableTopicDto[] = [];
    for (const topic of this.workspace.all.filter(nameMatches(query))) {
      const problem = logProblem(topic, day);
      if (problem === null) available.push(toTopicDto(topic, today, day));
      else unavailable.push({ topicId: topic.id, name: topic.name, problem, lastReviewed: topic.last });
    }
    return {
      list: { today, total: this.workspace.all.length, ...inLists(available), canUndo: this.workspace.canUndo },
      unavailable: unavailable.sort((a, b) => a.name.localeCompare(b.name)),
    };
  }
}
