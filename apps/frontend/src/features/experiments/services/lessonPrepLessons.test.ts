import { describe, expect, it } from "vitest";

import { assessmentStateByPlan, pendingNotesCountByPlan } from "./lessonPrepLessons";

describe("assessmentStateByPlan", () => {
  it("keys each plan version by whether its assessment exists and was sent", () => {
    const states = assessmentStateByPlan([
      { plan_version_id: "p1", has_assessment: true, released: false },
      { plan_version_id: "p2", has_assessment: true, released: true },
    ]);
    expect(states.get("p1")).toEqual({ ready: true, sent: false });
    expect(states.get("p2")).toEqual({ ready: true, sent: true });
  });
});

describe("pendingNotesCountByPlan", () => {
  it("counts notes per plan version and skips notes with no plan", () => {
    const counts = pendingNotesCountByPlan([
      { plan_version_id: "p1" },
      { plan_version_id: "p1" },
      { plan_version_id: null },
      { plan_version_id: "p2" },
    ]);
    expect([...counts]).toEqual([
      ["p1", 2],
      ["p2", 1],
    ]);
  });
});
