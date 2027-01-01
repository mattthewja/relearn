// What the user has written in reviews they haven't rated yet, by topic id.
// Kept only while Relearn runs.

export type Drafts = Readonly<Record<string, string>>;

/** The drafts with `text` for a topic. Emptying the box removes its draft. */
export function withDraft(drafts: Drafts, topicId: string, text: string): Drafts {
  const { [topicId]: _old, ...rest } = drafts;
  return text.trim() ? { ...rest, [topicId]: text } : rest;
}

/**
 * The drafts after undoing a review in which `recall` was written: it goes back
 * in the topic's box, before anything the user has written there since.
 */
export function withRestoredDraft(drafts: Drafts, topicId: string, recall: string): Drafts {
  const since = hasDraft(drafts, topicId) ? drafts[topicId] : null;
  return withDraft(drafts, topicId, since ? `${recall}\n\n${since}` : recall);
}

export function hasDraft(drafts: Drafts, topicId: string): boolean {
  return Object.hasOwn(drafts, topicId);
}
