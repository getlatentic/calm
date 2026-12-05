/** Makes a `switch` over a tagged union fail the build when a case is not handled. */
export function assertNever(value: never): never {
  throw new Error(`Unhandled case: ${JSON.stringify(value)}`);
}
