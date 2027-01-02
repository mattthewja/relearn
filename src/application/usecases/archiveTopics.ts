import { DomainError } from '../../domain/errors';
import { inSubject, subjectsOf } from '../../domain/subject';
import { setArchived, type TopicId } from '../../domain/topic';
import type { ChangeDto } from '../dto';
import type { TopicWorkspace } from '../topicWorkspace';
import { replaceTopic } from './shared';

/** Put one topic away, or bring it back with its step and date as they were. */
export class ArchiveTopic {
  constructor(private readonly workspace: TopicWorkspace) {}

  execute({ id, archived }: { readonly id: TopicId; readonly archived: boolean }): Promise<ChangeDto> {
    return this.workspace.mutate((topics) => {
      const updated = setArchived(this.workspace.find(id), archived);
      return { topics: replaceTopic(topics, updated), result: { kind: 'archived', archived, name: updated.name, due: updated.due } };
    });
  }
}

/** The same for every topic in a subject, as one change. */
export class ArchiveSubject {
  constructor(private readonly workspace: TopicWorkspace) {}

  execute({ subject, archived }: { readonly subject: string; readonly archived: boolean }): Promise<ChangeDto> {
    return this.workspace.mutate((topics) => {
      const affected = topics.filter((t) => inSubject(t, { name: subject }) && !!t.archived !== archived);
      const name = subjectsOf(affected)[0]?.name;
      if (name === undefined) throw new DomainError(`There is nothing to ${archived ? 'archive' : 'restore'} in that subject.`);
      return {
        topics: topics.map((t) => (affected.includes(t) ? setArchived(t, archived) : t)),
        result: { kind: 'subject-archived', archived, subject: name, count: affected.length },
      };
    });
  }
}
