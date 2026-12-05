import { describe, expect, it } from "vitest";

import type { ReviewLessonPlan } from "../api/lessonPlan";

import { compareViewOf } from "./planCompareRows";

const plan = (extra: Partial<ReviewLessonPlan>): ReviewLessonPlan => ({
  lesson_plan_objectives: [],
  steps: [],
  ...extra,
});

describe("compareViewOf", () => {
  it("titles the plan by subtopic, then topic, then a default", () => {
    expect(compareViewOf(plan({ subtopic: "S", topic: "T" })).title).toBe("S");
    expect(compareViewOf(plan({ topic: "T" })).title).toBe("T");
    expect(compareViewOf(plan({})).title).toBe("Lesson plan");
  });

  it("lists objective texts and says whether there are any", () => {
    const view = compareViewOf(
      plan({ lesson_plan_objectives: [{ objective_text: "Add" }] }),
    );
    expect(view.objectives).toEqual(["Add"]);
    expect(view.hasObjectives).toBe(true);
    expect(compareViewOf(plan({})).hasObjectives).toBe(false);
  });

  it("names a step by its role, else by its place", () => {
    const view = compareViewOf(
      plan({
        steps: [
          { step_role: "core", title: "Teach", blocks: [] },
          { blocks: [] },
        ],
      }),
    );
    expect(view.steps[0].kind).toBe("Core teaching");
    expect(view.steps[1].kind).toBe("Step 2");
    expect(view.steps[1].title).toBe("Untitled step");
  });

  it("keys a block by its id, else by its place", () => {
    const view = compareViewOf(
      plan({
        steps: [
          {
            blocks: [
              { id: "b1", type: "explanation", content: "x" },
              { type: "explanation", content: "y" },
            ] as never,
          },
        ],
      }),
    );
    expect(view.steps[0].blocks.map((b) => b.key)).toEqual(["b1", "0-1"]);
    expect(view.steps[0].hasBlocks).toBe(true);
  });
});
