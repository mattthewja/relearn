import type { LocalDate } from '../../domain/localDate';
import { activeSubjects, colorFinder, inSubject, subjectOf, subjectsOf, usableFilter, type SubjectFilter } from '../../domain/subject';
import { dayMarks, type Topic } from '../../domain/topic';
import { toTopicDto, type TopicDto, type TopicListDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';

export interface ListTopicsInput {
  /** Show only topics whose name contains this text, ignoring case. */
  readonly query?: string;
  /** Show only topics on this day of the calendar. */
  readonly on?: LocalDate;
  /** Show only this subject's topics. */
  readonly subject?: SubjectFilter;
}

const byName = (a: TopicDto, b: TopicDto) => a.name.localeCompare(b.name);
const byDue = (a: TopicDto, b: TopicDto) => a.due.localeCompare(b.due) || byName(a, b);

export const nameMatches = (query: string) => {
  const needle = query.trim().toLowerCase();
  return (topic: Topic) => !needle || topic.name.toLowerCase().includes(needle);
};

/** The subjects to choose from, and the filter to really use. */
export function subjectFacts(
  topics: readonly Topic[], asked: SubjectFilter,
): Pick<TopicListDto, 'subjects' | 'usesSubjects' | 'someWithoutSubject' | 'subjectFilter'> {
  return {
    subjects: activeSubjects(topics),
    usesSubjects: topics.some((t) => subjectOf(t) !== null),
    someWithoutSubject: topics.some((t) => !t.archived && subjectOf(t) === null),
    subjectFilter: usableFilter(topics, asked),
  };
}

/** The subjects of `archived`, with the colors they have among all the topics. */
function archivedSubjects(archived: readonly Topic[], all: readonly Topic[]): TopicListDto['archivedSubjects'] {
  return subjectsOf(all)
    .map((subject) => ({ ...subject, count: archived.filter((t) => inSubject(t, { name: subject.name })).length }))
    .filter(({ count }) => count > 0);
}

/** Sort topics into the two lists, and the archived ones. */
export function inLists(dtos: readonly TopicDto[]): Pick<TopicListDto, 'due' | 'later' | 'archived'> {
  return {
    due: dtos.filter((t) => t.section === 'due').sort(byDue),
    later: dtos.filter((t) => t.section === 'later').sort(byDue),
    archived: dtos.filter((t) => t.section === 'archived').sort(byName),
  };
}

/** The two lists, due now and coming up, and what is archived. */
export class ListTopics {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute({ query = '', on, subject = null }: ListTopicsInput = {}): TopicListDto {
    const today = this.clock.today();
    const named = nameMatches(query);
    const facts = subjectFacts(this.workspace.all, subject);
    const matches = (t: Topic) => named(t) && inSubject(t, facts.subjectFilter)
      && (on === undefined || dayMarks(t, today).some((mark) => mark.date === on));
    const colorOf = colorFinder(this.workspace.all);
    const found = this.workspace.all.filter(matches);
    const dtos = found.map((t) => toTopicDto(t, today, colorOf(t)));
    return {
      today,
      total: this.workspace.all.length,
      ...inLists(dtos),
      canUndo: this.workspace.canUndo,
      ...facts,
      archivedSubjects: archivedSubjects(found.filter((t) => t.archived), this.workspace.all),
    };
  }
}
