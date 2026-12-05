import type {
  ExperimentConditionRun,
  ExperimentDetail,
  ExperimentFocalCase,
} from "../lib/experiments";

export type LearnerNotes = {
  focalCase: ExperimentFocalCase;
  p0: ExperimentConditionRun | undefined;
  p1: ExperimentConditionRun | undefined;
};

/** A focal learner's case and their two notes (P0 and P1) in the latest H2 run, or null if the learner is not focal. */
export function learnerNotesOf(
  experiment: ExperimentDetail | undefined,
  learnerId: string,
): LearnerNotes | null {
  const execution = (experiment?.executions ?? [])
    .filter((item) => item.hypothesis === "H2")
    .sort((a, b) => (b.attempt_number ?? 0) - (a.attempt_number ?? 0))[0];
  const focalCase = execution?.focal_cases?.find((item) => item.learner_id === learnerId);
  if (!execution || !focalCase) return null;
  const runs = (execution.condition_runs ?? []).filter((run) => run.learner_id === learnerId);
  return {
    focalCase,
    p0: runs.find((run) => run.condition_code === "P0"),
    p1: runs.find((run) => run.condition_code === "P1"),
  };
}

export type LearnerCompareView =
  | {
      focalCase: ExperimentFocalCase;
      kind: "ready";
      /** The ids the side-by-side review needs; null when the two notes were not both made. */
      pair: null | { p0Id: string; p1Id: string; planVersionId: string; };
    }
  | { kind: "loading" }
  | { kind: "notFocal" };

/** Which one thing the learner comparison page shows. */
export function resolveLearnerCompare(
  loading: boolean,
  experiment: ExperimentDetail | undefined,
  learnerId: string,
): LearnerCompareView {
  if (loading) return { kind: "loading" };
  const notes = learnerNotesOf(experiment, learnerId);
  if (!notes) return { kind: "notFocal" };
  const planVersionId = experiment?.plan_version_id;
  const p0Id = notes.p0?.artefact_id;
  const p1Id = notes.p1?.artefact_id;
  const pair = planVersionId && p0Id && p1Id ? { planVersionId, p0Id, p1Id } : null;
  return { kind: "ready", focalCase: notes.focalCase, pair };
}
