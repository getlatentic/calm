/** An Error's own message, or `fallback` when what was thrown is not an Error. */
export function errorMessageOr(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}
