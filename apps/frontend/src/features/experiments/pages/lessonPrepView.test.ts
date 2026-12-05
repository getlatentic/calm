import { describe, expect, it } from "vitest";

import type { ExperimentSummary } from "../lib/experiments";

import { lessonPrepView } from "./lessonPrepView";

const experiment = (extra: object) =>
  ({
    experiment_id: "e1",
    experiment_title: "JSS1 Mathematics Week 9 Session 4: Primes",
    ...extra,
  }) as unknown as ExperimentSummary;

describe("lessonPrepView", () => {
  it("is loading while loading or before the lesson arrives", () => {
    expect(lessonPrepView(undefined, false).kind).toBe("loading");
    expect(lessonPrepView(experiment({}), true).kind).toBe("loading");
  });

  it("shows the lesson note card only once the plan is accepted", () => {
    const pending = lessonPrepView(experiment({ plan_version_id: "p1", baseline_approved_by: null }), false);
    expect(pending).toMatchObject({ kind: "ready", contentPlanVersionId: null });
    const accepted = lessonPrepView(experiment({ plan_version_id: "p1", baseline_approved_by: "t" }), false);
    expect(accepted).toMatchObject({ kind: "ready", contentPlanVersionId: "p1" });
  });
});
