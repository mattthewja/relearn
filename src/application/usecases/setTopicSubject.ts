import { assignSubject, subjectFor, subjectOf, type SubjectColor } from '../../domain/subject';
import type { TopicId } from '../../domain/topic';
import type { ChangeDto } from '../dto';
import type { TopicWorkspace } from '../topicWorkspace';

export interface SetTopicSubjectInput {
  readonly id: TopicId;
  /** Empty removes it. */
  readonly subject: string;
  /** A new color for the whole subject. */
  readonly color?: SubjectColor;
}

export class SetTopicSubject {
  constructor(private readonly workspace: TopicWorkspace) {}

  execute({ id, subject, color }: SetTopicSubjectInput): Promise<ChangeDto> {
    return this.workspace.mutate((topics) => {
      const before = this.workspace.find(id);
      const changed = assignSubject(topics, before, subject, color);
      const now = subjectOf(changed.find((t) => t.id === id)!);
      const result: ChangeDto = now !== null && color && now === subjectOf(before)
        ? { kind: 'subject-recolored', subject: now }
        : { kind: 'subject-set', name: before.name, subject: now };
      return { topics: changed, result };
    });
  }
}

/** The color a topic's subject would have if it were `subject`, to show before saving. Null for none. */
export class GetSubjectColor {
  constructor(private readonly workspace: TopicWorkspace) {}

  execute({ id, subject }: { readonly id: TopicId; readonly subject: string }): SubjectColor | null {
    return subjectFor(this.workspace.find(id), subject, this.workspace.all)?.color ?? null;
  }
}
