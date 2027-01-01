// What the user has written but not saved yet. Kept only while Relearn runs,
// so closing a panel or dialog never loses it.

/** A review that isn't rated yet. */
export interface Draft {
  /** What the user remembers. */
  readonly recall: string;
  /** What to work on next. */
  readonly note: string;
  /** Chosen, but waiting for the note. */
  readonly rating: 'hard' | 'forgot' | null;
}

/** By topic id. */
export type Drafts = Readonly<Record<string, Draft>>;

export const EMPTY_DRAFT: Draft = { recall: '', note: '', rating: null };

export function hasDraft(drafts: Drafts, topicId: string): boolean {
  return Object.hasOwn(drafts, topicId);
}

export function draftOf(drafts: Drafts, topicId: string): Draft {
  return (hasDraft(drafts, topicId) && drafts[topicId]) || EMPTY_DRAFT;
}

/** The drafts with part of one changed. A draft with nothing in it is removed. */
export function withDraft(drafts: Drafts, topicId: string, change: Partial<Draft>): Drafts {
  const draft = { ...draftOf(drafts, topicId), ...change };
  const { [topicId]: _old, ...rest } = drafts;
  return draft.recall.trim() || draft.note.trim() || draft.rating ? { ...rest, [topicId]: draft } : rest;
}

/**
 * The drafts after undoing a review: what was written in it goes back, before
 * anything the user has written for the topic since.
 */
export function withRestoredDraft(
  drafts: Drafts, topicId: string, undone: { readonly recall: string | null; readonly note: string | null },
): Drafts {
  const since = draftOf(drafts, topicId);
  const join = (before: string | null, after: string) => [before ?? '', after].filter((text) => text.trim()).join('\n\n');
  return withDraft(drafts, topicId, { recall: join(undone.recall, since.recall), note: join(undone.note, since.note) });
}

/** Notes on past reviews being edited, by topic and place in its history. */
export type NoteEdits = Readonly<Record<string, string>>;

export const noteEditKey = (topicId: string, index: number) => `${topicId}:${index}`;

/** The edits with one changed, or closed when `text` is null. */
export function withNoteEdit(edits: NoteEdits, key: string, text: string | null): NoteEdits {
  const { [key]: _old, ...rest } = edits;
  return text === null ? rest : { ...rest, [key]: text };
}
