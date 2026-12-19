import { describe, expect, it } from "vitest";

import type { BoardCell, BoardRow, BoardStep, LessonBoard } from "../api/board";

import {
  boardHasLesson,
  boardMinWidth,
  boardViewOf,
  lessonLength,
  sizeOnBoard,
  stepLabels,
  stillToAdd,
} from "./boardView";

const step = (step_id: string, kind: string, minutes: null | number = 5): BoardStep => ({
  step_id,
  kind,
  title: `Title ${step_id}`,
  summary: null,
  minutes,
  detail: null,
});

const row = (over: Partial<BoardRow> = {}): BoardRow => ({
  type: "lesson-note",
  label: "Lesson note",
  content_id: "AT-1",
  version: 1,
  writing: false,
  made_from: "LPV-1",
  count: "3 steps",
  cells: {},
  ...over,
});

const board = (over: Partial<LessonBoard> = {}): LessonBoard => ({
  drafting: null,
  plan: {
    version_id: "LPV-1",
    status: "draft",
    title: "Millions and billions",
    objective: null,
    minutes: 40,
    steps: [step("intro", "introduction"), step("core1", "development", 15), step("evaluation", "evaluation")],
  },
  changed_steps: [],
  rows: [],
  ...over,
});

describe("stepLabels", () => {
  it("names the opening and the check and counts the steps between", () => {
    expect(stepLabels(["introduction", "development", "development", "evaluation"])).toEqual([
      "Intro",
      "Step 1",
      "Step 2",
      "Check",
    ]);
  });
});

describe("lessonLength", () => {
  it("gives the minutes when the plan has them", () => {
    expect(lessonLength(40, 4)).toBe("40 min · 4 steps");
    expect(lessonLength(null, 1)).toBe("1 step");
  });
});

describe("boardViewOf", () => {
  it("waits while the board is read, and has no board without a plan", () => {
    expect(boardViewOf(undefined).kind).toBe("loading");
    expect(boardViewOf(board({ plan: null })).kind).toBe("noPlan");
    expect(boardHasLesson(board({ plan: null }))).toBe(false);
  });

  it("shows the plan as far as the agent has written it, before it has a version", () => {
    const drafting = {
      objectives: [],
      steps: [
        { title: "Recall", minutes: 5 },
        { title: "Count in millions", minutes: null },
      ],
      written: 1,
      total: 3,
    };
    const view = boardViewOf(board({ plan: null, drafting }));

    expect(view.kind).toBe("writing");
    expect(boardHasLesson(board({ plan: null, drafting }))).toBe(true);
    expect(view).toMatchObject({
      progress: "1 of 3 parts",
      columns: [
        { label: "Step 1", title: "Recall", time: "5 min" },
        { label: "Step 2", title: "Count in millions", time: null },
      ],
    });
  });

  it("lines each material's parts up under the plan's steps, leaving a gap where it has none", () => {
    const view = boardViewOf(
      board({
        rows: [
          row({
            cells: {
              intro: { state: "done", title: null, lines: ["Recall"], count: null },
              core1: { state: "writing", title: null, lines: [], count: null },
            },
          }),
        ],
      }),
    );
    if (view.kind !== "board") {
      throw new Error(view.kind);
    }
    expect(view.rows[0]?.cells.map((part) => part.cell.kind)).toEqual(["done", "writing", "none"]);
    expect(view.duration).toBe("40 min · 3 steps");
    expect(view.status).toEqual({ label: "Draft plan", tone: "neutral" });
  });

  it("keeps a part for the whole lesson apart from the steps", () => {
    const view = boardViewOf(
      board({ rows: [row({ cells: { lesson: { state: "done", title: "Test", lines: [], count: 10 } } })] }),
    );
    if (view.kind !== "board") {
      throw new Error(view.kind);
    }
    expect(view.rows[0]?.lessonWide?.kind).toBe("done");
    expect(view.rows[0]?.cells.every((part) => part.cell.kind === "none")).toBe(true);
  });

  it("marks the steps a plan change touched, and the parts under them", () => {
    const view = boardViewOf(
      board({
        changed_steps: ["intro"],
        rows: [row({ cells: { intro: { state: "done", title: null, lines: [], count: null } } })],
      }),
    );
    if (view.kind !== "board") {
      throw new Error(view.kind);
    }
    expect(view.columns.map((column) => column.changed)).toEqual([true, false, false]);
    expect(view.rows[0]?.cells[0]?.cell).toMatchObject({ kind: "done", changed: true });
    expect(view.status).toEqual({ label: "Materials out of date", tone: "amber" });
  });

  it("counts the parts to rewrite and asks for exactly those, naming each material and step", () => {
    const done: BoardCell = { state: "done", title: null, lines: [], count: null };
    const view = boardViewOf(
      board({
        changed_steps: ["intro", "core1"],
        rows: [
          row({ label: "Slides", cells: { intro: done, core1: done, evaluation: done } }),
          row({ label: "Lesson note", cells: { intro: done } }),
          row({ label: "Class test", cells: { evaluation: done } }),
        ],
      }),
    );
    if (view.kind !== "board") {
      throw new Error(view.kind);
    }
    expect(view.outOfDate).toBe("3 parts");
    expect(view.updateRequest).toContain("- Slides: Title intro; Title core1\n- Lesson note: Title intro");
    expect(view.updateRequest).not.toContain("Class test");
  });
});

it("offers to add only the materials with no row on the board, so a draft is not offered again", () => {
  const offered = [
    { type: "slide-deck", label: "Slides" },
    { type: "lesson-note", label: "Lesson note" },
  ];
  const rows = [{ type: "slide-deck" }];
  expect(stillToAdd(offered, rows)).toEqual([{ type: "lesson-note", label: "Lesson note" }]);
});

it("never offers the lesson plan on the board that shows it, even before the plans list knows it", () => {
  const offered = [
    { type: "lesson-plan", label: "Lesson plan" },
    { type: "lesson-note", label: "Lesson note" },
  ];
  expect(stillToAdd(offered, [])).toEqual([{ type: "lesson-note", label: "Lesson note" }]);
});

it("is wide enough for the materials' names and every step at its narrowest", () => {
  expect(boardMinWidth(4)).toBe("calc(7rem + 800px)");
});

describe("sizeOnBoard", () => {
  it("gives the count of the material's row, and nothing for one not on the board", () => {
    const read = board({ rows: [row()] });
    expect(sizeOnBoard(read, "AT-1")).toBe("3 steps");
    expect(sizeOnBoard(read, "AT-2")).toBeNull();
    expect(sizeOnBoard(undefined, "AT-1")).toBeNull();
  });
});
