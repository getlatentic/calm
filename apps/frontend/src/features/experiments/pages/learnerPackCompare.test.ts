import { describe, expect, it } from "vitest";

import type { ExperimentDetail } from "../lib/experiments";

import { resolveLearnerCompare } from "./learnerPackCompare";

function experimentWith(codes: string[]): ExperimentDetail {
  return {
    plan_version_id: "plan-1",
    executions: [
      {
        hypothesis: "H2",
        attempt_number: 1,
        focal_cases: [{ learner_id: "l1" }],
        condition_runs: codes.map((code) => ({
          learner_id: "l1",
          condition_code: code,
          artefact_id: `art-${code}`,
        })),
      },
    ],
  } as unknown as ExperimentDetail;
}

describe("resolveLearnerCompare", () => {
  it("is loading before anything else is judged", () => {
    expect(resolveLearnerCompare(true, undefined, "l1").kind).toBe("loading");
  });

  it("reports a learner who is not a focal learner", () => {
    expect(resolveLearnerCompare(false, experimentWith(["P0", "P1"]), "other").kind).toBe("notFocal");
  });

  it("offers the pair when both notes were made", () => {
    const view = resolveLearnerCompare(false, experimentWith(["P0", "P1"]), "l1");
    expect(view).toMatchObject({
      kind: "ready",
      pair: { planVersionId: "plan-1", p0Id: "art-P0", p1Id: "art-P1" },
    });
  });

  it("has no pair when a note is missing", () => {
    expect(resolveLearnerCompare(false, experimentWith(["P0"]), "l1")).toMatchObject({
      kind: "ready",
      pair: null,
    });
  });
});
