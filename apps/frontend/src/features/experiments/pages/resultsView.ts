import type { ExperimentDetail, ExperimentRatingsSummary, ExperimentStatistics } from "../lib/experiments";

export type ResultsView = "nothingYet" | "report" | "studyResults";

/** Which one thing the Results tab shows: a lesson that has not run has nothing, a concluded lesson with study ratings shows them, and anything else shows the report. */
export function resolveResultsView(input: {
  concluded: boolean;
  hasRun: boolean;
  hasStudyTally: boolean;
}): ResultsView {
  if (!input.hasRun) {
    return "nothingYet";
  }
  if (input.concluded && input.hasStudyTally) {
    return "studyResults";
  }
  return "report";
}

export const hasRun = (experiment: ExperimentDetail | undefined): boolean => (experiment?.executions?.length ?? 0) > 0;

/** An ended experiment's lesson is concluded: nothing is rated or imported any more. */
export const isConcluded = (experiment: ExperimentDetail | undefined): boolean =>
  experiment?.lifecycle_status === "ended";

export const studyPlanIds = (experiment: ExperimentDetail | undefined): string[] => {
  const planVersionId = experiment?.plan_version_id;
  return planVersionId ? [planVersionId] : [];
};

export type ReportFlags = { canImport: boolean; hasCharts: boolean; hasExpert: boolean };

/** Which parts of the report have something to show, from the ratings and statistics loaded. */
export function reportFlags(
  ratings: ExperimentRatingsSummary | undefined,
  stats: ExperimentStatistics | undefined,
  concluded: boolean,
): ReportFlags {
  const rated = stats ? stats.h1.n_ratings + stats.h2.n_ratings : 0;
  const audited = stats?.source_audit.n_ratings ?? 0;
  return {
    hasExpert: (ratings?.total_ratings ?? 0) > 0,
    hasCharts: rated > 0 || audited > 0,
    canImport: !concluded,
  };
}
