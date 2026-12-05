import type { GroupStat } from "./experiments";

const NO_VALUE = "—";
const EMPTY_STAT: GroupStat = { n: 0, mean: null, std: null };

/** A number to a fixed number of digits, or a dash when it is missing. */
export const fmt = (value: null | number | undefined, digits = 2): string => {
  if (value === null || value === undefined) {
    return NO_VALUE;
  }
  return value.toFixed(digits);
};

/** The spread after a mean ("± 0.40"), or nothing when there is no spread. */
export function spreadSuffix(stat: GroupStat): string {
  if (stat.std === null) {
    return "";
  }
  return ` ± ${fmt(stat.std)}`;
}

/** The statistics of one condition; a condition with no ratings has none. */
export function conditionStat(conditions: Record<string, GroupStat | undefined>, code: string): GroupStat {
  return conditions[code] ?? EMPTY_STAT;
}

/** A mean as the server sent it, or a dash when there is none. */
export const orDash = (value: null | number | undefined): number | string => value ?? NO_VALUE;
