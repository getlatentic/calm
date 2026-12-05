import { describe, expect, it } from "vitest";

import type { ExperimentConditionRun, ExperimentFocalCase } from "./experiments";

import { h2LearnerRows } from "./h2LearnerRows";

const focal = (learner: string): ExperimentFocalCase =>
  ({
    focal_case_id: `case-${learner}`,
    learner_id: learner,
    learner_name: null,
    focal_type: "weak",
    learner_state_snapshot: null,
  }) as unknown as ExperimentFocalCase;
const run = (learner: string, code: string, status: string, artefact: null | string): ExperimentConditionRun =>
  ({ learner_id: learner, condition_code: code, status, artefact_id: artefact }) as ExperimentConditionRun;

describe("h2LearnerRows", () => {
  it("orders by learner id and lists the notes not yet made", () => {
    const rows = h2LearnerRows(
      [focal("b"), focal("a")],
      [
        run("a", "P0", "succeeded", "x"),
        run("a", "P1", "running", null),
        run("b", "P0", "succeeded", "y"),
        run("b", "P1", "succeeded", "z"),
      ],
    );
    expect(rows.map((row) => row.learnerId)).toEqual(["a", "b"]);
    expect(rows[0].unmade).toEqual(["P1 running"]);
    expect(rows[1].unmade).toEqual([]);
  });
  it("says a note not started", () => {
    expect(h2LearnerRows([focal("a")], [])[0].unmade).toEqual(["P0 not started", "P1 not started"]);
  });
  it("heads the row with the id when there is no name, and says whether the notes can be compared", () => {
    const rows = h2LearnerRows([focal("a")], [run("a", "P0", "succeeded", "x"), run("a", "P1", "running", null)]);
    expect(rows[0]).toMatchObject({ displayName: "a", canCompare: false, unmadeLabel: "P1 running" });
    const ready = h2LearnerRows([focal("a")], [run("a", "P0", "succeeded", "x"), run("a", "P1", "succeeded", "y")]);
    expect(ready[0]).toMatchObject({ canCompare: true, unmadeLabel: "" });
  });
});
