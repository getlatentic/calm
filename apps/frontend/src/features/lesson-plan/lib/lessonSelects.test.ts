import { expect, it } from "vitest";

import { lessonIdOfSelect, lessonSelectsOf, NONE, workspaceIdOfSelect } from "./lessonSelects";

const workspace = {
  teacher_workspace_id: "w1",
  class_name: "SS1",
  subject_name: "Maths",
  term: "First",
  academic_year: "2026",
};
const lesson = { lesson_period_id: "L1", week_number: 2, period_number: 3, lesson_title: "Fractions" };

const input = (over: Partial<Parameters<typeof lessonSelectsOf>[0]> = {}) => ({
  workspaces: [workspace],
  workspaceId: null,
  lessons: { isLoading: false, withPlans: [] },
  lessonId: "",
  ...over,
});

it("holds nothing and waits for a class until one is chosen", () => {
  const selects = lessonSelectsOf(input());
  expect(selects.workspaceValue).toBe(NONE);
  expect(selects.lessonValue).toBe(NONE);
  expect(selects.lessonsDisabled).toBe(true);
  expect(selects.lessonOptions).toEqual([{ value: NONE, label: "Choose a lesson" }]);
});

it("names each class and lesson as a teacher reads them", () => {
  const selects = lessonSelectsOf(
    input({ workspaceId: "w1", lessonId: "L1", lessons: { isLoading: false, withPlans: [lesson] } }),
  );
  expect(selects.workspaceOptions[1]).toEqual({ value: "w1", label: "SS1 · Maths · First 2026" });
  expect(selects.lessonOptions[1]).toEqual({ value: "L1", label: "Week 2, period 3: Fractions" });
  expect(selects.lessonValue).toBe("L1");
  expect(selects.lessonsDisabled).toBe(false);
});

it("says no lesson has an approved plan only once a class is loaded and empty", () => {
  const empty = { isLoading: false, withPlans: [] };
  expect(lessonSelectsOf(input({ workspaceId: "w1", lessons: empty })).lessonOptions[0].label).toBe(
    "No lesson here has an approved plan",
  );
  expect(
    lessonSelectsOf(input({ workspaceId: "w1", lessons: { ...empty, isLoading: true } })).lessonOptions[0].label,
  ).toBe("Choose a lesson");
});

it("maps the none value back to nothing chosen", () => {
  expect(workspaceIdOfSelect(NONE)).toBeNull();
  expect(workspaceIdOfSelect("w1")).toBe("w1");
  expect(lessonIdOfSelect(NONE)).toBe("");
  expect(lessonIdOfSelect("L1")).toBe("L1");
});
