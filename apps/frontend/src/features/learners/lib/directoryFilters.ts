import type { Option } from "@/shared/components/ui/option-select";

// A Select item cannot carry an empty value, so "no filter" uses this one.
const ALL = "all";

/** The select's value for a filter: "all" while nothing is chosen. */
export const toFilterValue = (chosen: string): string => chosen || ALL;

/** The filter a select value stands for: empty for "all". */
export const fromFilterValue = (value: string): string => (value === ALL ? "" : value);

/** A filter's choices, led by the "all" choice. */
export function filterOptions<T>(
  allLabel: string,
  items: readonly T[] | undefined,
  toOption: (item: T) => Option,
): Option[] {
  return [{ value: ALL, label: allLabel }, ...(items ?? []).map(toOption)];
}

/** The directory's heading line: how many learners, and the experiment when one is open. */
export function directoryLede(total: number, experimentCode: string | undefined): string {
  const noun = total === 1 ? "learner" : "learners";
  const experiment = experimentCode ? `, in ${experimentCode}` : "";
  return `${total} ${noun} across every school${experiment}.`;
}
