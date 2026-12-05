import type { ExperimentExecution } from "./experiments";

export type ResultsSummary = {
  runCount: number;
  focalCaseCount: number;
  packetCount: number;
  hasRuns: boolean;
  /** How many condition runs are in each generation status. */
  statusCounts: Record<string, number>;
};

/** How many runs, focal cases and blinded packets the execution produced, and the runs by status. */
export function resultsSummary(execution: ExperimentExecution): ResultsSummary {
  const runs = execution.condition_runs ?? [];
  const statusCounts = runs.reduce<Record<string, number>>(
    (counts, run) => ({ ...counts, [run.status]: (counts[run.status] ?? 0) + 1 }),
    {},
  );
  return {
    runCount: runs.length,
    focalCaseCount: execution.focal_cases?.length ?? 0,
    packetCount: execution.packets?.length ?? 0,
    hasRuns: runs.length > 0,
    statusCounts,
  };
}
