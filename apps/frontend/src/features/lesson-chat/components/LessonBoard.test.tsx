// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, expect, it, vi } from "vitest";

import type { LessonBoard as Board } from "../api/board";

import { boardViewOf } from "../lib/boardView";
import { LessonBoard } from "./LessonBoard";

const noop = () => undefined;

// The jsdom test page has no ResizeObserver; the board measures whether its steps run past the edge.
beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      disconnect = noop;
      observe = noop;
      unobserve = noop;
    },
  );
});

const approvePlan = vi.hoisted(() => vi.fn());
const lesson = vi.hoisted(() => ({ board: undefined as Board | undefined }));

vi.mock("@/shared/hooks/useMediaQuery", () => ({ LG_UP: "lg", useMediaQuery: () => true }));
vi.mock("../hooks/useLessonHeading", () => ({
  useLessonHeading: () => ({ title: "Millions and billions", place: "JSS1 Mathematics · Week 1" }),
}));
vi.mock("../hooks/useLessonBoard", () => ({
  useLessonBoard: () => ({
    board: lesson.board,
    view: boardViewOf(lesson.board),
    failedToRead: false,
    approvePlan,
    approving: false,
    undoChange: vi.fn(),
    undoing: false,
    problem: null,
  }),
}));

const board: Board = {
  drafting: null,
  plan: {
    version_id: "LPV-1",
    status: "draft",
    title: "Millions and billions",
    objective: "Read numbers to a billion.",
    minutes: 40,
    steps: [
      { step_id: "intro", kind: "introduction", title: "Recall place value", summary: null, minutes: 5, detail: null },
    ],
  },
  changed_steps: [],
  rows: [
    {
      type: "slide-deck",
      label: "Slides",
      content_id: "AT-2",
      version: 3,
      writing: false,
      made_from: "LPV-1",
      count: "6 slides",
      cells: { intro: { state: "done", title: "Place value", lines: [], count: 2 } },
    },
  ],
};

const making = (busy = false) => ({
  busy,
  onAsk: vi.fn(),
  onClose: vi.fn(),
  onMake: vi.fn(),
  onOpen: vi.fn(),
  toMake: [{ type: "class-test", label: "Class test" }],
});

it("lays the plan's steps across and each material under them, and opens a material whole", () => {
  lesson.board = board;
  const make = making();
  render(<LessonBoard lessonId="L-1" making={make} />);

  expect(screen.getByText("Recall place value")).toBeTruthy();
  expect(screen.getByText("2 slides")).toBeTruthy();
  fireEvent.click(screen.getByText("Open ›"));
  expect(make.onOpen).toHaveBeenCalledWith("AT-2", 3);

  fireEvent.click(screen.getByText("+ Class test"));
  expect(make.onMake).toHaveBeenCalledWith({ type: "class-test", label: "Class test" });
});

it("approves the plan from its full reading", () => {
  lesson.board = board;
  render(<LessonBoard lessonId="L-1" making={making()} />);

  fireEvent.click(screen.getByText("Review plan"));
  expect(screen.getByText("Read numbers to a billion.")).toBeTruthy();
  fireEvent.click(screen.getByText("Approve plan"));

  expect(approvePlan).toHaveBeenCalledWith("LPV-1");
});

it("marks what a plan change touches and asks the agent to update it", () => {
  lesson.board = { ...board, changed_steps: ["intro"] };
  const make = making();
  render(<LessonBoard lessonId="L-1" making={make} />);

  expect(screen.getByText("Materials out of date")).toBeTruthy();
  expect(screen.getByText(/1 part of the materials still follow the old plan/)).toBeTruthy();
  expect(screen.getByText("Out of date")).toBeTruthy();
  expect(screen.getByText("Edited · 5 min")).toBeTruthy();
  fireEvent.click(screen.getByText("Rewrite 1 part"));

  expect(make.onAsk).toHaveBeenCalledWith(expect.stringContaining("- Slides: "));
  expect(make.onAsk).toHaveBeenCalledWith(expect.stringContaining("Do not ask which"));
});

it("shows the plan's steps as the agent writes them, with no review until it is saved", () => {
  lesson.board = {
    plan: null,
    changed_steps: [],
    rows: [],
    drafting: {
      objectives: [],
      steps: [
        { title: "Recall place value", minutes: 5 },
        { title: "Count in millions", minutes: 25 },
      ],
      written: 2,
      total: 3,
    },
  };
  const make = making();
  render(<LessonBoard lessonId="L-1" making={make} />);

  expect(screen.getByText("Writing the plan")).toBeTruthy();
  expect(screen.getByText("2 of 3 parts")).toBeTruthy();
  expect(screen.getByText("Recall place value")).toBeTruthy();
  expect(screen.getByText("Count in millions")).toBeTruthy();
  expect(screen.queryByText("Review plan")).toBeNull();
  fireEvent.click(screen.getByLabelText("Close the lesson"));
  expect(make.onClose).toHaveBeenCalled();
});

it("offers to make the plan when the lesson has none and none is being written", () => {
  lesson.board = { plan: null, changed_steps: [], rows: [], drafting: null };
  const make = making();
  render(<LessonBoard lessonId="L-1" making={make} />);

  fireEvent.click(screen.getByRole("button", { name: "Make lesson plan" }));

  expect(make.onMake).toHaveBeenCalledWith({ type: "lesson-plan", label: "Lesson plan" });
});

it("does not offer the plan again while the agent is busy with a message", () => {
  lesson.board = { plan: null, changed_steps: [], rows: [], drafting: null };
  const make = making(true);
  render(<LessonBoard lessonId="L-1" making={make} />);

  fireEvent.click(screen.getByRole("button", { name: "Make lesson plan" }));

  expect(make.onMake).not.toHaveBeenCalled();
});
