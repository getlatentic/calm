import { describe, expect, it } from "vitest";

import type { ExperimentConditionRun, ExperimentExecution } from "./experiments";

import { chosenDraw, failedConditionCodes, packDraws, runSucceeded } from "./conditionRuns";

const run = (code: string, status: string, artefact: null | string = null): ExperimentConditionRun => ({
  condition_run_id: `${code}-${status}`,
  execution_id: "EX",
  condition_code: code as ExperimentConditionRun["condition_code"],
  hypothesis: "H1",
  status,
  artefact_id: artefact,
});
const execution = (
  attempt: number,
  runs: ExperimentConditionRun[],
  hypothesis: "H1" | "H2" = "H1",
): ExperimentExecution => ({
  execution_id: `EX-${attempt}`,
  experiment_id: "EXP",
  hypothesis,
  attempt_number: attempt,
  status: "succeeded",
  condition_runs: runs,
});

describe("runSucceeded", () => {
  it("accepts every status that means the packs were produced", () => {
    expect(["succeeded", "completed", "done"].every(runSucceeded)).toBe(true);
    expect(["failed", "running", "queued"].some(runSucceeded)).toBe(false);
  });
});

describe("failedConditionCodes", () => {
  it("lists failed codes without a succeeded run of the same code, sorted", () => {
    const runs = [run("C3", "failed"), run("C1", "FAILED"), run("C2", "failed"), run("C2", "succeeded")];
    expect(failedConditionCodes(runs)).toEqual(["C1", "C3"]);
  });

  it("ignores runs that are neither failed nor succeeded", () => {
    expect(failedConditionCodes([run("C0", "running")])).toEqual([]);
  });
});

describe("packDraws", () => {
  const executions = [
    execution(2, [run("C1", "succeeded", "AT-2"), run("C2", "succeeded", "AT-X")]),
    execution(1, [run("C1", "completed", "AT-1"), run("C1", "failed", "AT-F"), run("c1", "done", null)]),
    execution(3, [run("C1", "succeeded", "AT-H2")], "H2"),
  ];

  it("takes each succeeded run of the condition that has a pack, oldest attempt first", () => {
    expect(packDraws(executions, "C1")).toEqual([
      { attempt: 1, artefactId: "AT-1" },
      { attempt: 2, artefactId: "AT-2" },
    ]);
  });

  it("matches the code in any case and leaves H2 executions out", () => {
    expect(packDraws(executions, "c1")).toHaveLength(2);
    expect(packDraws(executions, "C0")).toEqual([]);
  });

  it("does not reorder the executions it was given", () => {
    const before = executions.map((each) => each.attempt_number);
    packDraws(executions, "C1");
    expect(executions.map((each) => each.attempt_number)).toEqual(before);
  });
});

describe("chosenDraw", () => {
  const draws = [
    { attempt: 1, artefactId: "A" },
    { attempt: 2, artefactId: "B" },
  ];

  it("takes the requested attempt, else the latest", () => {
    expect(chosenDraw(draws, 1)?.artefactId).toBe("A");
    expect(chosenDraw(draws, 9)?.artefactId).toBe("B");
    expect(chosenDraw(draws, Number.NaN)?.artefactId).toBe("B");
  });

  it("is undefined without draws", () => {
    expect(chosenDraw([], 1)).toBeUndefined();
  });
});
