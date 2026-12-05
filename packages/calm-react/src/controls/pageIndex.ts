/** The part to show: the one asked for, kept inside the parts there are. */
export function clampIndex(wanted: number, count: number): number {
  return Math.max(0, Math.min(wanted, count - 1));
}

export const previousIndex = (index: number): number => Math.max(index - 1, 0);

export const nextIndex = (index: number, count: number): number => Math.min(index + 1, count - 1);

export const isFirstIndex = (index: number): boolean => index === 0;

export const isLastIndex = (index: number, count: number): boolean => index >= count - 1;

/** What the pager's bar says about the part shown: the caller's heading, else "Label X of Y". */
export function pagerTitle({
  index,
  count,
  label,
  heading,
}: {
  count: number;
  heading?: (index: number) => string;
  index: number;
  label: string;
}): string {
  return heading ? heading(index) : `${label} ${index + 1} of ${count}`;
}
