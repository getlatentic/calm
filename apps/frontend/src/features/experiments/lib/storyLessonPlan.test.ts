import { describe, expect, it } from "vitest";

import type { ExperimentStoryLessonPlan } from "./experiments";

import { lessonPlanView, type PlanStep, stepBlocks } from "./storyLessonPlan";

const plan = (over: Record<string, unknown>) => over as unknown as ExperimentStoryLessonPlan;

describe("lessonPlanView", () => {
  it("shows nothing for an empty plan", () => {
    expect(lessonPlanView(plan({}))).toMatchObject({
      showObjectives: false,
      showReferences: false,
      showSteps: false,
    });
  });

  it("shows each part that has content", () => {
    const view = lessonPlanView(
      plan({ lesson_plan_objectives: [{}], references: ["r"], steps: [{}] }),
    );
    expect(view).toMatchObject({ showObjectives: true, showReferences: true, showSteps: true });
  });
});

describe("stepBlocks", () => {
  it("keys a block by its id, else by its place in the step", () => {
    const step = { step_id: "s1", blocks: [{ id: "b1" }, {}] } as unknown as PlanStep;
    expect(stepBlocks(step).map((entry) => entry.key)).toEqual(["b1", "s1-1"]);
  });

  it("has no blocks when the step has none", () => {
    expect(stepBlocks({ step_id: "s1" } as unknown as PlanStep)).toEqual([]);
  });
});
