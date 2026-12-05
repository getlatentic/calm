/** Marks the end of an exhaustive `switch`: a case left unhandled fails the type check. */
export function assertNever(value: never): never {
  throw new Error(`Unhandled case: ${JSON.stringify(value)}`);
}
