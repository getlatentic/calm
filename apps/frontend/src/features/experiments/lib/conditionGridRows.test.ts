import { describe, expect, it } from "vitest";

import type { ExperimentConditionRun } from "./experiments";

import { conditionGridRows } from "./conditionGridRows";

const run = (code: string, status: string, artefact: null | string = null) =>
  ({
    condition_run_id: `${code}-${status}`,
    condition_code: code,
    status,
    artefact_id: artefact,
  }) as ExperimentConditionRun;

const context = { experimentBaseHref: "/x", c4Approved: false };

describe("conditionGridRows", () => {
  it("keeps the succeeded run per code and orders by code", () => {
    const rows = conditionGridRows(
      [run("C1", "succeeded"), run("C0", "failed"), run("C0", "succeeded"), run("C0", "failed")],
      context,
    );
    expect(rows.map((row) => [row.code, row.run.status])).toEqual([
      ["C0", "succeeded"],
      ["C1", "succeeded"],
    ]);
  });
  it("labels C4 by the teacher gate until approved", () => {
    expect(conditionGridRows([run("C4", "succeeded")], context)[0].badge).toEqual({
      variant: "default",
      label: "Teacher gate",
    });
    expect(conditionGridRows([run("C4", "succeeded")], { ...context, c4Approved: true })[0].badge).toEqual({
      variant: "success",
      label: "Teacher approved",
    });
  });
  it("a failed run is destructive with no gate, and C4 has no preview", () => {
    const [failed] = conditionGridRows([run("C4", "failed")], context);
    expect(failed.badge).toEqual({ variant: "destructive", label: "failed" });
    expect(failed.previewHref).toBeNull();
  });
  it("preview links carry the draw", () => {
    expect(conditionGridRows([run("C2", "succeeded")], { ...context, draw: 3 })[0].previewHref).toBe("/x/c2?draw=3");
  });
});
