// What the user has written in reviews they haven't rated yet, by topic id.
// Kept only while Relearn runs.

export type Drafts = Readonly<Record<string, string>>;

/** The drafts with `text` for a topic. Emptying the box removes its draft. */
export function withDraft(drafts: Drafts, topicId: string, text: string): Drafts {
  const { [topicId]: _old, ...rest } = drafts;
  return text.trim() ? { ...rest, [topicId]: text } : rest;
}

export function hasDraft(drafts: Drafts, topicId: string): boolean {
  return Object.hasOwn(drafts, topicId);
}
