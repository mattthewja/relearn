import type { LocalDate } from '../../domain/localDate';
import { colorFinder, inSubject, type SubjectFilter } from '../../domain/subject';
import { canLogReview, type Topic, type TopicId } from '../../domain/topic';
import { toTopicDto, type LoggableTopicsDto, type TopicDto, type UnavailableTopicDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';
import { inLists, nameMatches, subjectFacts } from './listTopics';

export interface ListLoggableTopicsInput {
  /** The day the review was done. */
  readonly day: LocalDate;
  readonly query?: string;
  /** Only this topic. */
  readonly id?: TopicId;
  /** Only this subject's topics. */
  readonly subject?: SubjectFilter;
}

/** The topics a review on `day` can be logged for, in the usual lists, and why the others can't be chosen. Archived ones are left out. */
export class ListLoggableTopics {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute({ day, query = '', id, subject = null }: ListLoggableTopicsInput): LoggableTopicsDto {
    const today = this.clock.today();
    const available: TopicDto[] = [];
    const unavailable: UnavailableTopicDto[] = [];
    const named = nameMatches(query);
    const facts = subjectFacts(this.workspace.all, subject);
    const matches = (t: Topic) => !t.archived && named(t) && inSubject(t, facts.subjectFilter) && (id === undefined || t.id === id);
    const colorOf = colorFinder(this.workspace.all);
    for (const topic of this.workspace.all.filter(matches)) {
      if (canLogReview(topic, day)) available.push(toTopicDto(topic, today, colorOf(topic), day));
      else unavailable.push({ topicId: topic.id, name: topic.name, lastReviewed: topic.last });
    }
    return {
      list: { today, total: this.workspace.all.length, ...inLists(available), canUndo: this.workspace.canUndo, ...facts, archivedSubjects: [] },
      unavailable: unavailable.sort((a, b) => a.name.localeCompare(b.name)),
    };
  }
}
