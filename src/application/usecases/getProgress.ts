import { byPeriod, percentOf, periodUnit, rangeStart, resultsOf, total, type DayResult, type Measure, type ProgressRange, type Result } from '../../domain/progress';
import { colorFinder, inSubject, subjectOf, usableFilter, type SubjectFilter } from '../../domain/subject';
import type { Topic, TopicId } from '../../domain/topic';
import type { ProgressDto, ProgressTopicDto, ScoreShareDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';

export interface GetProgressInput {
  readonly measure: Measure;
  readonly range: ProgressRange;
  /** Null: every subject. */
  readonly subject?: SubjectFilter;
  /** Only these topics. Empty: all of them in the subject. */
  readonly topicIds?: readonly TopicId[];
}

const share = (result: Result): ScoreShareDto => ({ percent: percentOf(result), count: result.count });

/** How the user has done over time, on every topic, one subject or chosen topics. Archived topics count too. */
export class GetProgress {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute({ measure, range, subject = null, topicIds = [] }: GetProgressInput): ProgressDto {
    const today = this.clock.today();
    const all = this.workspace.all;
    const colorOf = colorFinder(all);
    const describe = (t: Topic): ProgressTopicDto => ({
      id: t.id, name: t.name, subject: subjectOf(t), subjectColor: colorOf(t), archived: t.archived === true,
    });
    const filter = usableFilter(all, subject);
    const choices = all.filter((t) => inSubject(t, filter)).sort((a, b) => a.name.localeCompare(b.name));
    const chosen = choices.filter((t) => topicIds.includes(t.id));
    const withResults = (chosen.length > 0 ? chosen : choices).map((t) => ({ topic: t, results: resultsOf(t, measure) }));

    const first = withResults.flatMap(({ results }) => results.slice(0, 1).map((r) => r.date)).sort()[0];
    const from = rangeStart(range, today, first);
    const inRange = withResults
      .map(({ topic, results }) => ({ topic, results: results.filter((r) => r.date >= from && r.date <= today) }))
      .filter(({ results }) => results.length > 0);
    const results = inRange.flatMap((t) => t.results);
    const sum = total(results);
    const averages = (of: readonly DayResult[]) => byPeriod(of, from, today).map((p) => ({ from: p.from, to: p.to, ...share(p) }));
    return {
      today,
      from,
      unit: periodUnit(from, today),
      choices: choices.map(describe),
      chosenIds: chosen.map((t) => t.id),
      total: sum && share(sum),
      average: averages(results),
      topics: inRange
        .map((t) => ({ ...describe(t.topic), ...share(total(t.results)!), points: averages(t.results) }))
        .sort((a, b) => a.percent - b.percent || a.name.localeCompare(b.name)),
    };
  }
}
