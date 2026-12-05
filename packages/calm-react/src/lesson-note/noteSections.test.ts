import { describe, expect, it } from "vitest";

import type { LessonStepStructured } from "../blocks/lesson-schema";

import { layoutOptions, noteSectionViews, stepLabel } from "./noteSections";

const step = (id: string, title: string) => ({ step_id: id, type: "t", title }) as LessonStepStructured;
const sections = [
  { step_id: "a", body: "Body a" },
  { step_id: "b", body: "Body b" },
  { step_id: "z", body: "No step" },
];
const steps = [step("a", "Alpha"), step("b", "")];

describe("lesson note sections", () => {
  it("marks the chosen layout", () => {
    expect(layoutOptions("class").map((o) => [o.value, o.selected])).toEqual([
      ["prepared", false],
      ["class", true],
    ]);
  });
  it("labels a step by its number, and its title when it has one", () => {
    expect(stepLabel(0, step("a", "Alpha"))).toBe("Step 1 · Alpha");
    expect(stepLabel(1, step("b", ""))).toBe("Step 2");
    expect(stepLabel(2, undefined)).toBe("Step 3");
  });
  it("hands each section its step's activities only when shown as prepared", () => {
    const prepared = noteSectionViews({ sections, steps, layout: "prepared" });
    expect(prepared.map((v) => v.prose?.step_id ?? null)).toEqual(["a", "b", null]);
    expect(prepared.map((v) => v.label)).toEqual(["Step 1 · Alpha", "Step 2", "Step 3"]);
    expect(noteSectionViews({ sections, steps, layout: "class" }).map((v) => v.prose)).toEqual([null, null, null]);
  });
  it("shows no activities when the plan's steps are not given", () => {
    expect(noteSectionViews({ sections, steps: undefined, layout: "prepared" }).map((v) => v.prose)).toEqual([
      null,
      null,
      null,
    ]);
  });
});
