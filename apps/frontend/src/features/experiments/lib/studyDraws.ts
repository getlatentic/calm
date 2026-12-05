import type { ExperimentConditionRun, ExperimentExecution } from "./experiments";

/** The condition codes any draw ran, in code order. */
export function conditionCodes(draws: readonly ExperimentExecution[]): string[] {
  const codes = draws.flatMap((draw) => (draw.condition_runs ?? []).map((run) => run.condition_code));
  return [...new Set(codes)].sort((a, b) => a.localeCompare(b));
}

/** The run of one condition within one draw. */
export function runOfCondition(draw: ExperimentExecution, condition: string): ExperimentConditionRun | undefined {
  return (draw.condition_runs ?? []).find((run) => run.condition_code === condition);
}

/** Where a draw's pack for one condition is read. */
export function drawReadHref(experimentBaseHref: string, condition: string, draw: ExperimentExecution): string {
  return `${experimentBaseHref}/${condition.toLowerCase()}?draw=${draw.attempt_number}`;
}
