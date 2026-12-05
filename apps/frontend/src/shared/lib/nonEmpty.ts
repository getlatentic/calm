/** The text itself, or nothing when it is missing or empty, so `??` can supply a fallback. */
export const nonEmpty = (value: null | string | undefined): string | undefined =>
  value === null || value === undefined || value === "" ? undefined : value;
