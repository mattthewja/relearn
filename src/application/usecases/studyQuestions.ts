import {
  canKeepStudying, countForReview, keepStudying, recordStudy, scoreOf, startStudy, stepStudy, type StudyScope, type StudySession, type StudyStep,
} from '../../domain/questions';
import type { TopicId } from '../../domain/topic';
import { toAnswerDto, type ChangeDto, type StudyDto } from '../dto';
import type { Clock, RandomSource } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';
import { lastAnswerDto } from './getQuestions';
import { replaceTopic } from './shared';

/** Start going through a topic's questions, in a new random order. */
export class StartStudy {
  constructor(private readonly workspace: TopicWorkspace, private readonly random: RandomSource) {}

  execute({ id, scope }: { readonly id: TopicId; readonly scope: StudyScope }): StudySession {
    return startStudy(this.workspace.find(id), scope, () => this.random.next());
  }
}

/** Answer all the questions as part of a review, or go on with a session that was started before. */
export class StudyInReview {
  constructor(private readonly start: StartStudy) {}

  execute({ id, session }: { readonly id: TopicId; readonly session: StudySession | null }): StudySession {
    return countForReview(session ?? this.start.execute({ id, scope: 'all' }));
  }
}

/** Another round of the same questions, after a summary. Nothing in it is saved. */
export class KeepStudying {
  constructor(private readonly random: RandomSource) {}

  execute(session: StudySession): StudySession {
    return keepStudying(session, () => this.random.next());
  }
}

/**
 * Answer or stop. The answers of the first round are saved when it ends, by
 * the last question or by stopping.
 */
export class StepStudy {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  async execute({ id, session, step }: { readonly id: TopicId; readonly session: StudySession; readonly step: StudyStep }):
  Promise<{ readonly session: StudySession; readonly change: ChangeDto | null }> {
    const next = stepStudy(session, step);
    if (session.phase !== 'answering' || next.phase === 'answering' || next.answers.length === 0) return { session: next, change: null };
    const change = await this.workspace.mutate((topics) => {
      const updated = recordStudy(this.workspace.find(id), next, this.clock.today());
      return { topics: replaceTopic(topics, updated), result: { kind: 'studied-questions', name: updated.name } };
    });
    return { session: next, change };
  }
}

/** What to show for a session: the question being asked, or how it went. */
export class ShowStudy {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute({ id, session }: { readonly id: TopicId; readonly session: StudySession }): StudyDto {
    const { phase, queue, answers, unanswered, round, latest } = session;
    const results = { missed: 0, partly: 0, got: 0 };
    const asked = Object.values(latest).filter((last) => last.round === round);
    for (const { result } of asked) results[result]++;
    const current = phase === 'done' ? undefined : queue[0];
    return {
      phase,
      round,
      today: this.clock.today(),
      number: asked.length + 1,
      total: asked.length + queue.length,
      results,
      canKeepStudying: canKeepStudying(session),
      current: current ? { ...current, last: lastAnswerDto(this.workspace.find(id), current.id) } : null,
      score: scoreOf(answers),
      answers: answers.map(toAnswerDto),
      unanswered,
    };
  }
}
