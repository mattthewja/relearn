// What the user has written but not saved yet. Kept only while Relearn runs,
// so closing a panel or dialog never loses it.

export interface DraftWait {
  readonly count: string;
  readonly unit: string;
}

/** A review that isn't rated yet. */
export interface Draft {
  /** What the user remembers. */
  readonly recall: string;
  /** What to work on next. */
  readonly note: string;
  /** Chosen, but waiting for the note or for when to review next. */
  readonly rating: 'good' | 'hard' | 'forgot' | null;
  /** When to review next, if the user changed the suggestion for this rating. As typed. */
  readonly wait: DraftWait | null;
}

/** By `draftKey`. */
export type Drafts = Readonly<Record<string, Draft>>;

/** A review being logged on an earlier day has its own draft, beside the topic's usual one. */
export const draftKey = (topicId: string, logDay?: string) => (logDay === undefined ? topicId : `${topicId}@${logDay}`);

export const EMPTY_DRAFT: Draft = { recall: '', note: '', rating: null, wait: null };

export function hasDraft(drafts: Drafts, key: string): boolean {
  return Object.hasOwn(drafts, key);
}

export function draftOf(drafts: Drafts, key: string): Draft {
  return (hasDraft(drafts, key) && drafts[key]) || EMPTY_DRAFT;
}

/** The drafts with part of one changed. A draft with nothing in it is removed. */
export function withDraft(drafts: Drafts, key: string, change: Partial<Draft>): Drafts {
  const draft = { ...draftOf(drafts, key), ...change };
  const { [key]: _old, ...rest } = drafts;
  return draft.recall.trim() || draft.note.trim() || draft.rating ? { ...rest, [key]: draft } : rest;
}

/**
 * The drafts after undoing a review: what was written in it goes back, before
 * anything the user has written for it since.
 */
export function withRestoredDraft(
  drafts: Drafts, key: string, undone: { readonly recall: string | null; readonly note: string | null },
): Drafts {
  const since = draftOf(drafts, key);
  const join = (before: string | null, after: string) => [before ?? '', after].filter((text) => text.trim()).join('\n\n');
  return withDraft(drafts, key, { recall: join(undone.recall, since.recall), note: join(undone.note, since.note) });
}

/** A question being written, or changed when it has an id. */
export interface QuestionDraft {
  readonly questionId: string | null;
  readonly question: string;
  readonly answer: string;
}

/** Notes on past reviews being edited, by topic and place in its history. */
export type NoteEdits = Readonly<Record<string, string>>;

export const noteEditKey = (topicId: string, index: number) => `${topicId}:${index}`;

/** The edits with one changed, or closed when `text` is null. */
export function withNoteEdit(edits: NoteEdits, key: string, text: string | null): NoteEdits {
  const { [key]: _old, ...rest } = edits;
  return text === null ? rest : { ...rest, [key]: text };
}
