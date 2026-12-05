import { describe, expect, it } from "vitest";

import type { ExperimentDetail } from "../lib/experiments";

import { resolveLessonPlanPreview } from "./lessonPlanPreview";

const experiment = { experiment_id: "e1" } as ExperimentDetail;
const base = { loading: false, experiment, planVersionId: "p1", plan: { id: 1 }, planFailed: false };

describe("resolveLessonPlanPreview", () => {
  it("waits while loading", () => {
    expect(resolveLessonPlanPreview({ ...base, loading: true, experiment: undefined }).kind).toBe("loading");
  });

  it("says which of experiment and plan is missing", () => {
    expect(resolveLessonPlanPreview({ ...base, experiment: undefined }).kind).toBe("noExperiment");
    expect(resolveLessonPlanPreview({ ...base, planVersionId: undefined }).kind).toBe("noPlan");
  });

  it("keeps the plan version when the plan could not be loaded", () => {
    expect(resolveLessonPlanPreview({ ...base, planFailed: true })).toEqual({
      kind: "planFailed",
      planVersionId: "p1",
    });
    expect(resolveLessonPlanPreview({ ...base, plan: undefined }).kind).toBe("planFailed");
  });

  it("carries the plan when ready", () => {
    expect(resolveLessonPlanPreview(base)).toEqual({ kind: "ready", planVersionId: "p1", plan: { id: 1 } });
  });
});
