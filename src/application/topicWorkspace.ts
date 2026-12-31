// Holds the loaded topics, applies changes one at a time, saves them, and
// keeps the history for Undo. Use cases change topics only through here.
import type { Topic, TopicId } from '../domain/topic';
import { ReadOnlyError, TopicNotFoundError, TopicsUnreadableError } from './errors';
import type { TopicRepository } from './ports';

export type LoadState =
  | { readonly status: 'not-loaded' }
  | { readonly status: 'ready' }
  | { readonly status: 'unreadable'; readonly location: string; readonly reason: string };

export class TopicWorkspace {
  private topics: readonly Topic[] = [];
  private history: (readonly Topic[])[] = [];
  private state: LoadState = { status: 'not-loaded' };
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly repository: TopicRepository, private readonly undoLimit = 50) {}

  async load(): Promise<LoadState> {
    try {
      this.topics = await this.repository.load();
      this.history = [];
      this.state = { status: 'ready' };
    } catch (err) {
      if (!(err instanceof TopicsUnreadableError)) throw err;
      this.topics = [];
      this.state = { status: 'unreadable', location: err.location, reason: err.reason };
    }
    return this.state;
  }

  get loadState(): LoadState {
    return this.state;
  }

  get all(): readonly Topic[] {
    return this.topics;
  }

  get canUndo(): boolean {
    return this.state.status === 'ready' && this.history.length > 0;
  }

  find(id: TopicId): Topic {
    const topic = this.topics.find((t) => t.id === id);
    if (!topic) throw new TopicNotFoundError(id);
    return topic;
  }

  /**
   * Change the list and save it. `change` gets the current list and returns
   * the new one plus a result. Changes run in order, never at the same time.
   * If saving fails, the list goes back to how it was and the error is thrown.
   */
  mutate<T>(change: (topics: readonly Topic[]) => { topics: readonly Topic[]; result: T }): Promise<T> {
    return this.enqueue(async () => {
      this.requireReady();
      const before = this.topics;
      const { topics, result } = change(before);
      await this.persist(topics, before);
      this.history.push(before);
      if (this.history.length > this.undoLimit) this.history.shift();
      return result;
    });
  }

  /** Go back one change. Returns false if there is nothing to undo. */
  undo(): Promise<boolean> {
    return this.enqueue(async () => {
      this.requireReady();
      const previous = this.history.at(-1);
      if (!previous) return false;
      await this.persist(previous, this.topics);
      this.history.pop();
      return true;
    });
  }

  private async persist(next: readonly Topic[], before: readonly Topic[]): Promise<void> {
    this.topics = next;
    try {
      await this.repository.save(next);
    } catch (err) {
      this.topics = before;
      throw err;
    }
  }

  /** Throws if the topics could not be loaded, so an unread list is never mistaken for an empty one. */
  requireReady(): void {
    if (this.state.status !== 'ready') throw new ReadOnlyError();
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.catch(() => {}).then(task);
    this.queue = run;
    return run;
  }
}
