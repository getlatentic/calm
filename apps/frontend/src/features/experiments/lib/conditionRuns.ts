import type { ExperimentConditionRun, ExperimentExecution } from "./experiments";

const SUCCEEDED_STATUS = /succeed|complete|done/i;

/** Whether a condition run (or execution) status means its packs were produced. */
export function runSucceeded(status: string): boolean {
  return SUCCEEDED_STATUS.test(status);
}

/** Condition codes that failed and have no succeeded run of the same code, sorted. */
export function failedConditionCodes(runs: readonly ExperimentConditionRun[]): string[] {
  const succeeded = new Set(
    runs.filter((run) => runSucceeded(run.status)).map((run) => run.condition_code),
  );
  const failed = new Set(
    runs
      .filter((run) => !runSucceeded(run.status) && run.status.toLowerCase().includes("fail"))
      .map((run) => run.condition_code),
  );
  return [...failed].filter((code) => !succeeded.has(code)).sort((a, b) => a.localeCompare(b));
}

export type PackDraw = { artefactId: string; attempt: number; };

/**
 * Every succeeded run of one H1 condition that has a pack, one per execution
 * (a study's draws), oldest first. `conditionCode` is compared without case.
 */
export function packDraws(
  executions: readonly ExperimentExecution[],
  conditionCode: string,
): PackDraw[] {
  const wanted = conditionCode.toLowerCase();
  return executions
    .filter((execution) => execution.hypothesis === "H1")
    .sort((a, b) => a.attempt_number - b.attempt_number)
    .flatMap((execution) =>
      (execution.condition_runs ?? []).flatMap((run) =>
        run.condition_code.toLowerCase() === wanted && runSucceeded(run.status) && run.artefact_id
          ? [{ attempt: execution.attempt_number, artefactId: run.artefact_id }]
          : [],
      ),
    );
}

/** The draw the `?draw=N` query names, else the latest; undefined when there are none. */
export function chosenDraw(draws: readonly PackDraw[], requested: number): PackDraw | undefined {
  return draws.find((each) => each.attempt === requested) ?? draws[draws.length - 1];
}
