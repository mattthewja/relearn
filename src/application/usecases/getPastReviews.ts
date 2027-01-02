import { scoreOf, studyInReview, type Study } from '../../domain/questions';
import { colorFinder } from '../../domain/subject';
import type { TopicId } from '../../domain/topic';
import { toAnswerDto, type PastEntryDto, type PastReviewsDto, type ScoredAnswersDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';

const scored = ({ answers, unanswered = 0 }: Study): ScoredAnswersDto => ({ score: scoreOf(answers)!, unanswered, answers: answers.map(toAnswerDto) });

/** What was done on a topic, newest first, with what the user wrote each time. */
export class GetPastReviews {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute(id: TopicId): PastReviewsDto {
    const topic = this.workspace.find(id);
    const { history = [], studies = [] } = topic;
    const ofReviews = history.map((_, index) => studyInReview(topic, index));
    const studiesAfter = (count: number): PastEntryDto[] => studies.flatMap((study, index) => (
      Math.min(study.after, history.length) !== count || ofReviews.includes(study) ? []
        : [{ result: 'questions', index, date: study.date, ...scored(study) }]));
    const entries = [
      ...studiesAfter(0),
      ...history.flatMap(({ date, result, recall, note }, index): PastEntryDto[] => [
        { index, date, result, recall: recall ?? null, note: note ?? null, questions: ofReviews[index] ? scored(ofReviews[index]) : null },
        ...studiesAfter(index + 1),
      ]),
    ].reverse();
    return { topicId: topic.id, name: topic.name, subjectColor: colorFinder(this.workspace.all)(topic), today: this.clock.today(), entries };
  }
}
