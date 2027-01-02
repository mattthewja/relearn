import { answersTo, scoreOf, weakQuestions } from '../../domain/questions';
import type { Topic, TopicId } from '../../domain/topic';
import type { DatedAnswerDto, ListedQuestionDto, QuestionsDto, QuestionSort } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';

const toDto = ({ date, result, text }: ReturnType<typeof answersTo>[number]): DatedAnswerDto => ({ date, result, text: text ?? null });

export function lastAnswerDto(topic: Topic, questionId: string): DatedAnswerDto | null {
  const last = answersTo(topic, questionId)[0];
  return last ? toDto(last) : null;
}

/** By average score; `sign` 1 for the lowest first. Questions never answered come last either way. */
const byScore = (sign: 1 | -1) => (a: ListedQuestionDto, b: ListedQuestionDto) => {
  if (!a.stats || !b.stats) return Number(!a.stats) - Number(!b.stats);
  const average = ({ points, answered }: NonNullable<ListedQuestionDto['stats']>) => points / answered;
  return sign * (average(a.stats) - average(b.stats));
};

export interface GetQuestionsInput {
  readonly id: TopicId;
  /** Only questions with this text in them. */
  readonly query?: string;
  readonly sort?: QuestionSort;
  /** Keep this one in the list whatever the query is: it is being edited. */
  readonly editing?: string | null;
}

/** A topic's questions, the newest first unless sorted otherwise, and how the user has done on each. */
export class GetQuestions {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute({ id, query = '', sort = 'newest', editing = null }: GetQuestionsInput): QuestionsDto {
    const topic = this.workspace.find(id);
    const all = topic.questions ?? [];
    const wanted = query.trim().toLocaleLowerCase();
    const questions = all
      .filter((q) => q.id === editing || q.question.toLocaleLowerCase().includes(wanted))
      .map((q): ListedQuestionDto => {
        const answers = answersTo(topic, q.id);
        const counts = { missed: 0, partly: 0, got: 0 };
        for (const { result } of answers) counts[result]++;
        const score = scoreOf(answers);
        return { ...q, last: lastAnswerDto(topic, q.id), stats: score && { ...score, counts }, history: answers.map(toDto) };
      })
      .reverse(); // they are kept in the order they were added
    if (sort !== 'newest') questions.sort(byScore(sort === 'weakest' ? 1 : -1));
    return {
      topicId: topic.id,
      name: topic.name,
      today: this.clock.today(),
      total: all.length,
      questions,
      weakCount: weakQuestions(topic).length,
      score: scoreOf(all.flatMap((q) => answersTo(topic, q.id))),
    };
  }
}
