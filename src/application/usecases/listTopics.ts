import type { LocalDate } from '../../domain/localDate';
import { dayMarks, type Topic } from '../../domain/topic';
import { toTopicDto, type TopicDto, type TopicListDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';

export interface ListTopicsInput {
  /** Show only topics whose name contains this text, ignoring case. */
  readonly query?: string;
  /** Show only topics on this day of the calendar. */
  readonly on?: LocalDate;
}

const byName = (a: TopicDto, b: TopicDto) => a.name.localeCompare(b.name);
const byDue = (a: TopicDto, b: TopicDto) => (a.due ?? '').localeCompare(b.due ?? '') || byName(a, b);
const byLastReviewed = (a: TopicDto, b: TopicDto) => a.lastReviewed.localeCompare(b.lastReviewed) || byName(a, b);

export const nameMatches = (query: string) => {
  const needle = query.trim().toLowerCase();
  return (topic: Topic) => !needle || topic.name.toLowerCase().includes(needle);
};

/** Sort topics into the three lists. */
export function inLists(dtos: readonly TopicDto[]): Pick<TopicListDto, 'due' | 'pick' | 'later'> {
  return {
    due: dtos.filter((t) => t.section === 'due').sort(byDue),
    pick: dtos.filter((t) => t.section === 'pick').sort(byLastReviewed),
    later: dtos.filter((t) => t.section === 'later').sort(byDue),
  };
}

/** The three lists: due now, waiting for a date, and coming up. */
export class ListTopics {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute({ query = '', on }: ListTopicsInput = {}): TopicListDto {
    const today = this.clock.today();
    const named = nameMatches(query);
    const matches = (t: Topic) => named(t)
      && (on === undefined || dayMarks(t, today).some((mark) => mark.date === on));
    const dtos = this.workspace.all.filter(matches).map((t) => toTopicDto(t, today));
    return {
      today,
      total: this.workspace.all.length,
      ...inLists(dtos),
      canUndo: this.workspace.canUndo,
    };
  }
}
