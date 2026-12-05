import type { ExperimentStatistics, H2Pair } from "./experiments";

const SYNTHETIC_CAPTION = "Illustrative — synthetic dry-run ratings until expert ratings are collected.";

/** What the three headline charts draw from. */
export type HeadlineCharts = {
  caption: string | undefined;
  h2Pairs: H2Pair[];
  statistics: ExperimentStatistics;
};

export type EvaluationChartsView =
  { charts: HeadlineCharts; kind: "full" } | { charts: HeadlineCharts; kind: "headline" } | { kind: "none" };

/**
 * The H2 chart takes the within-rating paired scores; the legacy separate-packet pairs are the
 * fallback for archived experiments rated before the paired-packet redesign.
 */
function headlineCharts(statistics: ExperimentStatistics): HeadlineCharts {
  const pairedByFocal = statistics.h2.paired_p0_p1.by_focal;
  return {
    statistics,
    caption: statistics.synthetic ? SYNTHETIC_CAPTION : undefined,
    h2Pairs: pairedByFocal.length > 0 ? pairedByFocal : statistics.h2.pairs,
  };
}

/** "headline" is the three story charts; "full" adds the rest of the dashboard suite. */
export function resolveEvaluationCharts(
  statistics: ExperimentStatistics | undefined,
  variant: "full" | "headline",
): EvaluationChartsView {
  if (!statistics) {
    return { kind: "none" };
  }
  if (variant === "headline") {
    return { kind: "headline", charts: headlineCharts(statistics) };
  }
  return { kind: "full", charts: headlineCharts(statistics) };
}
