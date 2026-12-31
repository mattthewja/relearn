import type { Topic } from '../../domain/topic';

/** The list with `updated` in place of the topic that has its id. */
export function replaceTopic(topics: readonly Topic[], updated: Topic): readonly Topic[] {
  return topics.map((t) => (t.id === updated.id ? updated : t));
}
