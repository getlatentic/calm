import type {
  ExperimentConditionRun,
  ExperimentDetail,
  ExperimentExecution,
  Hypothesis,
} from "./experiments";

import { studyDraws, studyRunOf } from "./studyRecord";

/** What fills the lab's main slot. */
export type Lane =
  | { kind: "concluded"; note: null | string }
  | { kind: "panel" }
  | { kind: "planGate" };

/** How the lab shows the produced condition packs. */
export type ConditionsView =
  | { draws: ExperimentExecution[]; kind: "study"; }
  | { kind: "grid" }
  | { kind: "none" };

/** The hypothesis's executions, latest attempt first, so `[0]` is the current generation. */
export function executionsOf(
  executions: readonly ExperimentExecution[] | undefined,
  hypothesis: Hypothesis,
): ExperimentExecution[] {
  return (executions ?? [])
    .filter((item) => item.hypothesis === hypothesis)
    .sort((a, b) => (b.attempt_number ?? 0) - (a.attempt_number ?? 0));
}

/**
 * H1 generates only from the experiment's own plan once the teacher has authored and
 * frozen it. H2 always follows a frozen plan, so it is never held here.
 */
function planAwaitsTeacher(hypothesis: Hypothesis, experiment: ExperimentDetail): boolean {
  const planFrozen = Boolean(experiment.plan_version_id && experiment.baseline_approved_by);
  return hypothesis === "H1" && !planFrozen;
}

/** An ended experiment's record is read, never regenerated; H2 may simply not have run. */
function concludedNote(
  hypothesis: Hypothesis,
  latest: ExperimentExecution | null,
  experiment: ExperimentDetail,
): null | string {
  if (hypothesis !== "H2" || latest) return null;
  const fromTheStudy = (experiment.executions ?? []).some((item) => studyRunOf(item) !== null);
  return fromTheStudy ? "Not in the study's Part 2." : "H2 was not run before this experiment ended.";
}

export function laneOf(
  hypothesis: Hypothesis,
  experiment: ExperimentDetail,
  latest: ExperimentExecution | null,
): Lane {
  if (experiment.lifecycle_status === "ended") {
    return { kind: "concluded", note: concludedNote(hypothesis, latest, experiment) };
  }
  return planAwaitsTeacher(hypothesis, experiment) ? { kind: "planGate" } : { kind: "panel" };
}

export function conditionsViewOf(
  hypothesis: Hypothesis,
  executions: readonly ExperimentExecution[],
  conditionRuns: readonly ExperimentConditionRun[],
): ConditionsView {
  if (hypothesis !== "H1") return { kind: "none" };
  const draws = studyDraws([...executions]);
  if (draws) return { kind: "study", draws };
  return conditionRuns.length > 0 ? { kind: "grid" } : { kind: "none" };
}
