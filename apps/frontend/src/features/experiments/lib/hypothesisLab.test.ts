import { describe, expect, it } from "vitest";

import type { ExperimentConditionRun, ExperimentDetail, ExperimentExecution } from "./experiments";

import { conditionsViewOf, executionsOf, laneOf } from "./hypothesisLab";

const execution = (
  attempt: number,
  hypothesis: "H1" | "H2" = "H1",
  studyRun?: string,
): ExperimentExecution => ({
  execution_id: `EX-${attempt}-${hypothesis}`,
  experiment_id: "EXP",
  hypothesis,
  attempt_number: attempt,
  status: "succeeded",
  runtime_snapshot: studyRun ? { study_run: studyRun } : null,
});
const experiment = (over: Partial<ExperimentDetail>): ExperimentDetail =>
  ({
    experiment_id: "EXP",
    plan_version_id: "PV",
    baseline_approved_by: "T",
    lifecycle_status: "active",
    executions: [],
    ...over,
  }) as ExperimentDetail;
const conditionRun = { condition_run_id: "CR" } as ExperimentConditionRun;

describe("executionsOf", () => {
  it("keeps the hypothesis's executions, latest attempt first, without reordering the input", () => {
    const all = [execution(1), execution(3), execution(2, "H2"), execution(2)];
    expect(executionsOf(all, "H1").map((each) => each.attempt_number)).toEqual([3, 2, 1]);
    expect(all.map((each) => each.attempt_number)).toEqual([1, 3, 2, 2]);
  });

  it("is empty without executions", () => {
    expect(executionsOf(undefined, "H2")).toEqual([]);
  });
});

describe("laneOf", () => {
  it("holds H1 at the plan gate until the plan is authored and frozen", () => {
    expect(laneOf("H1", experiment({ baseline_approved_by: null }), null)).toEqual({ kind: "planGate" });
    expect(laneOf("H1", experiment({ plan_version_id: null }), null)).toEqual({ kind: "planGate" });
    expect(laneOf("H1", experiment({}), null)).toEqual({ kind: "panel" });
  });

  it("never holds H2 at the plan gate", () => {
    expect(laneOf("H2", experiment({ baseline_approved_by: null }), null)).toEqual({ kind: "panel" });
  });

  it("concludes an ended experiment whatever its plan", () => {
    const ended = experiment({ lifecycle_status: "ended", baseline_approved_by: null });
    expect(laneOf("H1", ended, null)).toEqual({ kind: "concluded", note: null });
  });

  it("explains an H2 that never ran, by whether the study had a Part 2", () => {
    const ended = { lifecycle_status: "ended" };
    expect(laneOf("H2", experiment(ended), null)).toEqual({
      kind: "concluded",
      note: "H2 was not run before this experiment ended.",
    });
    const fromStudy = experiment({ ...ended, executions: [execution(1, "H1", "S1")] });
    expect(laneOf("H2", fromStudy, null)).toEqual({ kind: "concluded", note: "Not in the study's Part 2." });
  });

  it("has nothing to explain when H2 did run", () => {
    const ended = experiment({ lifecycle_status: "ended" });
    expect(laneOf("H2", ended, execution(1, "H2"))).toEqual({ kind: "concluded", note: null });
  });
});

describe("conditionsViewOf", () => {
  it("shows an imported study's executions as draws", () => {
    const draws = [execution(2, "H1", "S"), execution(1, "H1", "S")];
    const view = conditionsViewOf("H1", draws, []);
    expect(view.kind === "study" && view.draws.map((each) => each.attempt_number)).toEqual([1, 2]);
  });

  it("shows the grid when H1's latest generation has condition runs", () => {
    expect(conditionsViewOf("H1", [execution(1)], [conditionRun])).toEqual({ kind: "grid" });
    expect(conditionsViewOf("H1", [execution(1)], [])).toEqual({ kind: "none" });
  });

  it("shows nothing for H2", () => {
    expect(conditionsViewOf("H2", [execution(1, "H2", "S")], [conditionRun])).toEqual({ kind: "none" });
  });
});
