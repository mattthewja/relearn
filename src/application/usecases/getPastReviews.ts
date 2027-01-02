import { scoreOf } from '../../domain/questions';
import { colorFinder } from '../../domain/subject';
import type { TopicId } from '../../domain/topic';
import type { PastEntryDto, PastReviewsDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';

/** What was done on a topic, newest first, with what the user wrote each time. */
export class GetPastReviews {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute(id: TopicId): PastReviewsDto {
    const topic = this.workspace.find(id);
    const { history = [], studies = [] } = topic;
    const studiesAfter = (count: number): PastEntryDto[] => studies.flatMap(({ date, answers, unanswered = 0, after }, index) => (
      Math.min(after, history.length) !== count ? [] : [{
        result: 'questions', index, date, score: scoreOf(answers)!, unanswered,
        answers: answers.map(({ question, result, text }) => ({ question, result, text: text ?? null })),
      }]));
    const entries = [
      ...studiesAfter(0),
      ...history.flatMap(({ date, result, recall, note }, index): PastEntryDto[] => [
        { index, date, result, recall: recall ?? null, note: note ?? null }, ...studiesAfter(index + 1),
      ]),
    ].reverse();
    return { topicId: topic.id, name: topic.name, subjectColor: colorFinder(this.workspace.all)(topic), today: this.clock.today(), entries };
  }
}
