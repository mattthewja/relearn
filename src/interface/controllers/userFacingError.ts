/** An error whose message can be shown to the user as it is. */
export class UserFacingError extends Error {
  override name = 'UserFacingError';
}
