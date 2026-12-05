import type { Hypothesis } from "./experiments";

type ExperimentsPageViewInput = {
  title: string;
  hypothesis: Hypothesis | undefined;
  total: number;
  filterCount: number;
};

/** The heading, count line and filter button text of the experiments list. */
export function experimentsPageView({ title, hypothesis, total, filterCount }: ExperimentsPageViewInput) {
  return {
    heading: hypothesis ? `${title} · ${hypothesis}` : title,
    lede: `${total} ${total === 1 ? "experiment" : "experiments"}`,
    filtersLabel: filterCount ? ` (${filterCount})` : "",
  };
}
