import { expect, it } from "vitest";

import { lessonRouteOf } from "./lessonRoute";

it("reads a lesson's own page", () => {
  expect(lessonRouteOf("/app/lessons/P-1")).toEqual({
    kind: "lesson",
    lessonPeriodId: "P-1",
  });
});

it("reads the pages of a lesson's plan, material and evidence", () => {
  expect(lessonRouteOf("/app/lesson-plan/LP-1")).toEqual({
    kind: "plan",
    planId: "LP-1",
  });
  expect(lessonRouteOf("/app/pack-reviews/A-1")).toEqual({
    kind: "pack",
    artefactId: "A-1",
  });
  expect(lessonRouteOf("/app/pack-reviews")).toBeNull();
  expect(lessonRouteOf("/app/content/C-1")).toEqual({
    kind: "content",
    contentId: "C-1",
  });
  expect(lessonRouteOf("/app/diagnostics/LPV-1")).toEqual({
    kind: "diagnostic",
    planVersionId: "LPV-1",
  });
});

it("reads nothing from a page that is about no lesson yet", () => {
  expect(lessonRouteOf("/app/lesson-plan")).toBeNull();
  expect(lessonRouteOf("/app/lesson-plan/new")).toBeNull();
  expect(lessonRouteOf("/app/lesson-plan/manual")).toBeNull();
  expect(lessonRouteOf("/app/learners/ST-1")).toBeNull();
});

it("names no lesson for an address with a broken escape", () => {
  expect(lessonRouteOf("/app/lessons/100%")).toBeNull();
  expect(lessonRouteOf("/app/content/%E0%A4%A")).toBeNull();
});
