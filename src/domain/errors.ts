/** A business rule was broken, for example an empty topic name. */
export class DomainError extends Error {
  override name = 'DomainError';
}
