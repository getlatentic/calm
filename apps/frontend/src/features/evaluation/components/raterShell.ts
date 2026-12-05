import type { EvaluationHypothesis } from "../types";

export const laneLabel: Record<EvaluationHypothesis, string> = {
  H1: "Lesson match",
  H2: "Learner comparison",
};

// Short rater-facing badge for the compact sidebar. The thesis labels
// (`H1` / `H2`) are not surfaced to raters; the badge picks up the lane name.
export const laneBadge: Record<EvaluationHypothesis, string> = {
  H1: "MATCH",
  H2: "COMPARE",
};

export const BAR_CLASS = "rounded-none border-border font-semibold";
