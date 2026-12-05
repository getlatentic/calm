import type { ExperimentFocalLearnerOption } from "./experiments";

const CHECKED_CLASS = "border-primary bg-accent/40";
const UNCHECKED_CLASS = "border-border bg-card";

export type CandidateView = {
  checked: boolean;
  className: string;
  disabled: boolean;
  evidenceLabel: string;
};

/** Adds the learner when absent and removes it when present. */
export function toggleLearnerId(selected: readonly string[], learnerId: string): string[] {
  if (selected.includes(learnerId)) {
    return selected.filter((id) => id !== learnerId);
  }
  return [...selected, learnerId];
}

/** What one shortlist candidate shows: its box style, whether it can be ticked, and its evidence line. */
export function candidateView(candidate: ExperimentFocalLearnerOption, selected: readonly string[]): CandidateView {
  const checked = selected.includes(candidate.learner_id);
  const evidenceLabel = candidate.has_evidence
    ? `Evidence: ${candidate.latest_diagnostic_id}`
    : "No learner evidence yet";
  return {
    checked,
    disabled: !candidate.has_evidence,
    className: `rounded-3xl border p-4 transition ${checked ? CHECKED_CLASS : UNCHECKED_CLASS}`,
    evidenceLabel,
  };
}
