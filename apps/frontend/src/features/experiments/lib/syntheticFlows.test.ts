import { describe, expect, it } from "vitest";

import type { SyntheticProgressEvent } from "./experiments";

import { resolveRunStatus } from "./syntheticFlows";

const none = { loop: null, ratings: null, teacher_review: null, students: null, generation: null };
const event = (type: SyntheticProgressEvent["type"], extra: Partial<SyntheticProgressEvent> = {}) => ({
  type,
  flow: "x",
  phase: "p",
  ...extra,
});

describe("resolveRunStatus", () => {
  it("has no run when no flow has an event", () => {
    expect(resolveRunStatus(none)).toEqual({ kind: "noRun" });
  });
  it("features the running flow over a downstream finished one", () => {
    const view = resolveRunStatus({
      ...none,
      ratings: event("done"),
      generation: event("progress", { done: 1, total: 4, message: "go" }),
    });
    expect(view).toMatchObject({
      kind: "flows",
      featured: { key: "generation", status: "1/4" },
      tone: "active",
      percent: 25,
      message: "go",
      others: [{ key: "ratings", status: "done" }],
    });
  });
  it("features the most downstream flow when none is running, and shows errors", () => {
    const view = resolveRunStatus({ ...none, students: event("done"), ratings: event("error") });
    expect(view).toMatchObject({ featured: { key: "students" }, tone: "done", percent: 100 });
    expect(resolveRunStatus({ ...none, loop: event("error") })).toMatchObject({ tone: "error", percent: 8 });
  });
});
