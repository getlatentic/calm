import { expect, it } from "vitest";

import type { LessonRoute } from "./lessonRoute";

import { lessonScope, routeIds, versionIdFor } from "./lessonScope";

const plan: LessonRoute = { kind: "plan", planId: "p1" };
const pack: LessonRoute = { kind: "pack", artefactId: "a1" };
const content: LessonRoute = { kind: "content", contentId: "c1" };
const diagnostic: LessonRoute = { kind: "diagnostic", planVersionId: "v1" };
const found = { packVersionId: "vp", contentVersionId: "vc" };

it("takes only the id that matches the address", () => {
  expect(routeIds(plan)).toEqual({ planId: "p1", contentId: "", artefactId: "" });
  expect(routeIds(pack)).toEqual({ planId: "", contentId: "", artefactId: "a1" });
  expect(routeIds(content)).toEqual({ planId: "", contentId: "c1", artefactId: "" });
  expect(routeIds(null)).toEqual({ planId: "", contentId: "", artefactId: "" });
});

it("finds the plan version from the address, the pack or the content", () => {
  expect(versionIdFor(diagnostic, found)).toBe("v1");
  expect(versionIdFor(pack, found)).toBe("vp");
  expect(versionIdFor(content, found)).toBe("vc");
  expect(versionIdFor(pack, { packVersionId: undefined, contentVersionId: "vc" })).toBe("");
});

it("is in the lesson an address names, with nothing left to find", () => {
  const lesson: LessonRoute = { kind: "lesson", lessonPeriodId: "l1" };
  expect(lessonScope(lesson, { planLessonId: undefined, versionLessonId: undefined, loading: true })).toEqual({
    lessonPeriodId: "l1",
    resolving: false,
  });
});

it("takes the lesson from the plan on a plan page and from the version otherwise", () => {
  const lessons = { planLessonId: "lp", versionLessonId: "lv", loading: false };
  expect(lessonScope(plan, lessons).lessonPeriodId).toBe("lp");
  expect(lessonScope(pack, lessons).lessonPeriodId).toBe("lv");
});

it("is resolving only while the lesson is unknown and a lookup is still loading", () => {
  const none = { planLessonId: undefined, versionLessonId: undefined };
  expect(lessonScope(pack, { ...none, loading: true })).toEqual({ lessonPeriodId: null, resolving: true });
  expect(lessonScope(pack, { ...none, loading: false }).resolving).toBe(false);
  expect(lessonScope(pack, { planLessonId: undefined, versionLessonId: "lv", loading: true }).resolving).toBe(false);
});
