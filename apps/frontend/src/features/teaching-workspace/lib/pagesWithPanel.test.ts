import { expect, it } from "vitest";

import { hasPanel } from "./pagesWithPanel";

it("fills the frame for a lesson's home", () => {
  expect(hasPanel("/research/teacher/lessons/abc")).toBe(true);
});

it("pads the pages that have no panel yet", () => {
  expect(hasPanel("/research/teacher/learners")).toBe(false);
  expect(hasPanel("/research/teacher/lesson-plan")).toBe(false);
});
