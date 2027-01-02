import { addQuestion, changeQuestion, deleteQuestion, type QuestionText } from '../../domain/questions';
import type { Topic, TopicId } from '../../domain/topic';
import type { ChangeDto } from '../dto';
import type { IdGenerator } from '../ports';
import type { TopicWorkspace } from '../topicWorkspace';
import { replaceTopic } from './shared';

type Kind = 'question-added' | 'question-changed' | 'question-deleted';

const edit = (workspace: TopicWorkspace, id: TopicId, kind: Kind, change: (topic: Topic) => Topic): Promise<ChangeDto> =>
  workspace.mutate((topics) => {
    const updated = change(workspace.find(id));
    return { topics: replaceTopic(topics, updated), result: { kind, name: updated.name } };
  });

export class AddQuestion {
  constructor(private readonly workspace: TopicWorkspace, private readonly ids: IdGenerator) {}

  execute({ id, ...text }: { readonly id: TopicId } & QuestionText): Promise<ChangeDto> {
    return edit(this.workspace, id, 'question-added', (topic) => {
      // Ids in past answers are taken too: a deleted question's answers must not pass to a new one.
      const asked = (topic.studies ?? []).flatMap((s) => s.answers);
      const taken = new Set([...(topic.questions ?? []), ...asked].map((q) => q.id));
      return addQuestion(topic, this.ids.next(taken), text);
    });
  }
}

export class ChangeQuestion {
  constructor(private readonly workspace: TopicWorkspace) {}

  execute({ id, questionId, ...text }: { readonly id: TopicId; readonly questionId: string } & QuestionText): Promise<ChangeDto> {
    return edit(this.workspace, id, 'question-changed', (topic) => changeQuestion(topic, questionId, text));
  }
}

export class DeleteQuestion {
  constructor(private readonly workspace: TopicWorkspace) {}

  execute({ id, questionId }: { readonly id: TopicId; readonly questionId: string }): Promise<ChangeDto> {
    return edit(this.workspace, id, 'question-deleted', (topic) => deleteQuestion(topic, questionId));
  }
}
