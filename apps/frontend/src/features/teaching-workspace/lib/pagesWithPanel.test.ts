import { expect, it } from "vitest";

import { hasPanel } from "./pagesWithPanel";

it("fills the frame for a lesson's home", () => {
  expect(hasPanel("/research/teacher/lessons/abc")).toBe(true);
});

it("fills the frame for an opened plan, not for the generator or manual entry", () => {
  expect(hasPanel("/research/teacher/lesson-plan/LP-1")).toBe(true);
  expect(hasPanel("/research/teacher/lesson-plan/new")).toBe(false);
  expect(hasPanel("/research/teacher/lesson-plan/manual")).toBe(false);
});

it("pads the pages that have no panel yet", () => {
  expect(hasPanel("/research/teacher/learners")).toBe(false);
  expect(hasPanel("/research/teacher/lesson-plan")).toBe(false);
});
