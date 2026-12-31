/** The topics data exists but can't be read. It must be kept, never overwritten. */
export class TopicsUnreadableError extends Error {
  override name = 'TopicsUnreadableError';
  constructor(readonly location: string, readonly reason: string) {
    super(`Can't read ${location}: ${reason}`);
  }
}

/** Changes are refused because the topics could not be loaded. */
export class ReadOnlyError extends Error {
  override name = 'ReadOnlyError';
  constructor() {
    super('Your topics could not be read, so changes are not saved.');
  }
}

/** The file chosen for import is not a usable list of topics. Nothing was changed. */
export class ImportFileError extends Error {
  override name = 'ImportFileError';
}

export class TopicNotFoundError extends Error {
  override name = 'TopicNotFoundError';
  constructor(id: string) {
    super(`No topic with id ${id}.`);
  }
}
