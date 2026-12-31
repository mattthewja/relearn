import type { LocalDate } from '../../domain/localDate';
import { setNextDate, type TopicId } from '../../domain/topic';
import type { ChangeDto } from '../dto';
import type { Clock } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';
import { replaceTopic } from './shared';

export interface SetNextDateInput {
  readonly id: TopicId;
  readonly date: LocalDate;
}

/** Pick the next date, or change it. */
export class SetNextDate {
  constructor(private readonly workspace: TopicWorkspace, private readonly clock: Clock) {}

  execute({ id, date }: SetNextDateInput): Promise<ChangeDto> {
    return this.workspace.mutate((topics) => {
      const updated = setNextDate(this.workspace.find(id), date, this.clock.today());
      return { topics: replaceTopic(topics, updated), result: { kind: 'date-set', name: updated.name, due: date } };
    });
  }
}
