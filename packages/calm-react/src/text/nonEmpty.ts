/** The value, or the fallback when it is missing or an empty string. */
export function nonEmpty(value: null | string | undefined, fallback: string): string {
  return value === null || value === undefined || value === "" ? fallback : value;
}
