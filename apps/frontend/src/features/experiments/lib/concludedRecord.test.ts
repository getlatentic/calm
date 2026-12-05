import { describe, expect, it } from "vitest";

import type { ExperimentDetail } from "./experiments";

import { concludedRecord } from "./concludedRecord";

const run = (code: string, status: string, learner: null | string = null) => ({
  condition_code: code,
  status,
  learner_id: learner,
});

describe("concludedRecord", () => {
  it("counts only succeeded notes, per hypothesis", () => {
    const experiment = {
      executions: [
        { hypothesis: "H1", condition_runs: [run("C1", "succeeded"), run("C0", "succeeded"), run("C2", "failed")] },
        { hypothesis: "H1", condition_runs: [run("C0", "completed")] },
        { hypothesis: "H2", condition_runs: [run("P0", "done", "a"), run("P1", "done", "a"), run("P0", "done", "b")] },
      ],
    } as unknown as ExperimentDetail;
    expect(concludedRecord(experiment)).toEqual({
      classNotes: 3,
      learnerNotes: 3,
      learners: 2,
      conditions: ["C0", "C1"],
      draws: 2,
    });
  });
  it("is empty without executions", () => {
    expect(concludedRecord({} as ExperimentDetail).classNotes).toBe(0);
  });
});
