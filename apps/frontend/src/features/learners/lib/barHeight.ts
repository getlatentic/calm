/** The share used for a bar when a test has no counts: half way. */
const UNCOUNTED_SHARE = 0.5;

/** A bar's height as a CSS percentage, from its share (0 to 1), never shorter than `floor` percent. */
export function barHeight(share: null | number, floor: number): string {
  const percent = Math.round((share ?? UNCOUNTED_SHARE) * 100);
  return `${Math.max(floor, percent)}%`;
}

/** A bar's width as a CSS percentage of its share (0 to 1). */
export function barWidth(share: number): string {
  return `${Math.round(share * 100)}%`;
}
