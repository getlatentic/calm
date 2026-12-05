/** The value, or an error naming what is missing. */
export function must<T>(value: null | T | undefined, what: string): T {
  if (value === null || value === undefined) {
    throw new Error(`missing: ${what}`);
  }
  return value;
}
