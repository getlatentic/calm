import { expect, it } from "vitest";

import type { BoardPlan, LessonBoard } from "../api/board";
import type { Board } from "./boardView";

import { planReading, stepPage } from "./boardPages";
import { boardViewOf } from "./boardView";

const plan: BoardPlan = {
  version_id: "LPV-1",
  status: "draft",
  title: "Millions and billions",
  objective: "Read and write numbers to a billion.",
  minutes: 40,
  steps: [
    {
      step_id: "intro",
      kind: "introduction",
      title: "Recall place value",
      summary: null,
      minutes: 5,
      detail: "Ask...",
    },
    { step_id: "core1", kind: "development", title: null, summary: null, minutes: null, detail: null },
  ],
};

const lesson: LessonBoard = {
  plan,
  drafting: null,
  changed_steps: [],
  rows: [
    {
      type: "lesson-note",
      label: "Lesson note",
      content_id: "AT-1",
      version: 1,
      writing: false,
      made_from: "LPV-1",
      count: null,
      cells: { intro: { state: "done", title: null, lines: ["Recall"], count: null } },
    },
  ],
};

function boardOf(input: LessonBoard): Board {
  const view = boardViewOf(input);
  if (view.kind !== "board") {
    throw new Error(view.kind);
  }
  return view;
}

it("shows one step with each material's part for it, and knows its ends", () => {
  const first = stepPage(boardOf(lesson), 0);
  expect(first).toMatchObject({ isFirst: true, isLast: false, where: "1 of 2 · 5 min" });
  expect(first?.jumps.map((jump) => [jump.label, jump.current])).toEqual([
    ["Intro", true],
    ["1", false],
  ]);
  expect(first?.parts.map((part) => part.cell.kind)).toEqual(["done"]);

  const second = stepPage(boardOf(lesson), 1);
  expect(second).toMatchObject({ isFirst: false, isLast: true, where: "2 of 2" });
  expect(second?.jumps.map((jump) => jump.current)).toEqual([false, true]);
  expect(second?.parts.map((part) => part.cell.kind)).toEqual(["none"]);
});

it("keeps the step inside a plan that lost steps, and shows nothing for a plan with none", () => {
  expect(stepPage(boardOf(lesson), 7)?.column.id).toBe("core1");
  expect(stepPage(boardOf({ ...lesson, plan: { ...plan, steps: [] } }), 0)).toBeNull();
});

it("reads the plan out step by step, with each step's place and time", () => {
  expect(planReading(plan)).toEqual({
    title: "Millions and billions",
    objective: "Read and write numbers to a billion.",
    approved: false,
    stepsHeading: "Teaching steps · 40 min",
    steps: [
      { id: "intro", heading: "Intro · 5 min", title: "Recall place value", detail: "Ask..." },
      { id: "core1", heading: "Step 1", title: "Step 1", detail: null },
    ],
  });
});
