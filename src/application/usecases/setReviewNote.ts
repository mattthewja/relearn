import { setReviewNote, type TopicId } from '../../domain/topic';
import type { ChangeDto } from '../dto';
import type { TopicWorkspace } from '../topicWorkspace';
import { replaceTopic } from './shared';

export interface SetReviewNoteInput {
  readonly id: TopicId;
  /** The review's place in the topic's history. */
  readonly index: number;
  /** Empty removes the note. */
  readonly note: string;
}

/** Add, change or remove the note on what to work on after one review. */
export class SetReviewNote {
  constructor(private readonly workspace: TopicWorkspace) {}

  execute({ id, index, note }: SetReviewNoteInput): Promise<ChangeDto> {
    return this.workspace.mutate((topics) => {
      const updated = setReviewNote(this.workspace.find(id), index, note);
      const kind = updated.history?.[index]?.note ? 'review-note-saved' : 'review-note-removed';
      return { topics: replaceTopic(topics, updated), result: { kind, name: updated.name } };
    });
  }
}
