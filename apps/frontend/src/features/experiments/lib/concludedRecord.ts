import type { ExperimentDetail } from "./experiments";

import { runSucceeded } from "./conditionRuns";

export type ConcludedRecord = {
  classNotes: number;
  /** Conditions the class notes cover, in code order. */
  conditions: string[];
  /** Class-note draws taken. */
  draws: number;
  learnerNotes: number;
  /** Learners who have a Part 2 note. */
  learners: number;
};

/** What a concluded experiment produced: its succeeded class notes (H1) and learner notes (H2). */
export function concludedRecord(experiment: ExperimentDetail): ConcludedRecord {
  const executions = experiment.executions ?? [];
  const succeededRuns = (hypothesis: string) =>
    executions
      .filter((execution) => execution.hypothesis === hypothesis)
      .flatMap((execution) => execution.condition_runs ?? [])
      .filter((run) => runSucceeded(run.status));
  const classNotes = succeededRuns("H1");
  const learnerNotes = succeededRuns("H2");
  return {
    classNotes: classNotes.length,
    learnerNotes: learnerNotes.length,
    learners: new Set(learnerNotes.flatMap((run) => (run.learner_id ? [run.learner_id] : []))).size,
    conditions: [...new Set(classNotes.map((run) => run.condition_code))].sort((a, b) => a.localeCompare(b)),
    draws: executions.filter((execution) => execution.hypothesis === "H1").length,
  };
}
