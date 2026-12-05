import type { StudyRatingsTally } from "@/features/study-ratings/types";

import type { InvestigationExperimentRow } from "./experiments";

export type InvestigationTableRow = {
  experimentId: string;
  isSandbox: boolean;
  judgements: number;
  place: string;
  raters: number;
  scores: number;
  status: string;
  title: string;
};

export type InvestigationTable = {
  rows: InvestigationTableRow[];
  showPlace: boolean;
  showRatings: boolean;
  showStatus: boolean;
};

const placeOf = (experiment: InvestigationExperimentRow) =>
  [experiment.school_name, experiment.subject_name].filter(Boolean).join(" · ") || "—";

/**
 * A study's lessons in code order. A column every row shares says nothing and is left out: the
 * school and subject when there is one, the status when every run succeeded. The ratings columns
 * show only when the study has tallies.
 */
export function investigationTable(
  experiments: readonly InvestigationExperimentRow[],
  tallies: readonly StudyRatingsTally[],
): InvestigationTable {
  const sorted = [...experiments].sort((a, b) => a.experiment_code.localeCompare(b.experiment_code));
  const tally = new Map(tallies.map((each) => [each.plan_version_id, each]));
  return {
    showPlace: new Set(sorted.map(placeOf)).size > 1,
    showStatus: sorted.some((row) => row.status !== "succeeded"),
    showRatings: tallies.length > 0,
    rows: sorted.map((row) => {
      const counts = row.plan_version_id ? tally.get(row.plan_version_id) : undefined;
      return {
        experimentId: row.experiment_id,
        title: row.lesson_title ?? row.experiment_code,
        isSandbox: Boolean(row.is_sandbox),
        place: placeOf(row),
        status: row.status,
        scores: counts?.scores ?? 0,
        judgements: counts?.judgements ?? 0,
        raters: counts?.raters ?? 0,
      };
    }),
  };
}
