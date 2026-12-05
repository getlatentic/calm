import { expect, it } from "vitest";

import { planHeldLine, planReadyLine } from "./planReady";

const step = (minutes: null | number) =>
  ({ step_id: `s${minutes}`, title: "Step", duration_minutes: minutes }) as never;

it("says what the written plan holds", () => {
  expect(
    planReadyLine({
      steps: [step(10), step(30)],
      lesson_plan_objectives: [{ objective_text: "a" }, { objective_text: "b" }],
    }),
  ).toBe("The plan is ready: 2 objectives, 2 steps, 40 minutes.");
});

it("falls back to the curriculum's objectives, and leaves out what it does not know", () => {
  expect(planReadyLine({ steps: [step(null)], curriculum_objectives: [{ objective_text: "a" }] })).toBe(
    "The plan is ready: 1 objective, 1 step.",
  );
});

it("speaks of a plan already there as what it has", () => {
  expect(planHeldLine({ steps: [step(45)], curriculum_objectives: [{ objective_text: "a" }] })).toBe(
    "It has 1 objective, 1 step, 45 minutes.",
  );
});
