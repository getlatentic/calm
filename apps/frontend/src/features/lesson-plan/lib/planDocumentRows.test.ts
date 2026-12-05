import type { LessonStepStructured } from "@calm/react";

import { expect, it } from "vitest";

import { objectiveTextsOf, stepRowsOf } from "./planDocumentRows";

const step = (id: string, minutes: number) =>
  ({ step_id: id, title: id, duration_minutes: minutes }) as unknown as LessonStepStructured;

it("states the plan's own objectives when it has some", () => {
  expect(
    objectiveTextsOf({
      lesson_plan_objectives: [{ objective_text: "own" }],
      curriculum_objectives: [{ objective_text: "curriculum" }],
    }),
  ).toEqual(["own"]);
});

it("falls back to the curriculum's objectives, and to none", () => {
  expect(objectiveTextsOf({ lesson_plan_objectives: [], curriculum_objectives: [{ objective_text: "c" }] })).toEqual([
    "c",
  ]);
  expect(objectiveTextsOf({ lesson_plan_objectives: null })).toEqual([]);
});

it("numbers each step from 1 and gives it its share of the lesson", () => {
  const rows = stepRowsOf([step("a", 10), step("b", 30)], null, undefined);
  expect(rows.map((row) => [row.number, row.share])).toEqual([
    [1, 25],
    [2, 75],
  ]);
});

it("marks the step being revised and the steps changed", () => {
  const rows = stepRowsOf([step("a", 10), step("b", 10), step("c", 10)], "a", new Set(["b"]));
  expect(rows.map((row) => row.mark)).toEqual(["revising", "changed", undefined]);
});
