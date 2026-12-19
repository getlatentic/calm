import { assertNever } from "@/shared/lib/assertNever";

import type { BoardCell, BoardRow, BoardStep, DraftingPlan, LessonBoard } from "../api/board";

import { PLAN_TYPE } from "./notMade";
import { readableMath } from "./previewText";

/** A plan step as a column heading. */
export type StepColumn = {
  /** A plan change touched this step. */
  changed: boolean;
  id: string;
  /** Where it falls in the lesson: Intro, Step 1, Check. */
  label: string;
  /** What sits at the heading's right: its time, led by "Edited" when a plan change touched it. */
  side: null | string;
  summary: null | string;
  time: null | string;
  title: string;
};

export type CellView =
  | {
      changed: boolean;
      /** How many slides the part has, for slides. */
      count: null | number;
      countText: null | string;
      /** The lines run together, for a part drawn in one line, such as the slides after the first. */
      inOneLine: string;
      kind: "done";
      lines: string[];
      /** Slides are drawn as a slide with its title; other parts as text. */
      look: "slides" | "text";
      title: null | string;
    }
  | { kind: "none" }
  | { kind: "waiting" }
  | { kind: "writing" };

export type StepCell = { cell: CellView; stepId: string };

export type RowView = {
  /** One cell for each column, in order. */
  cells: StepCell[];
  contentId: null | string;
  count: null | string;
  label: string;
  /** A part for the whole lesson rather than one step, such as a test whose questions span steps. */
  lessonWide: CellView | null;
  type: string;
  version: null | number;
};

export type PlanStatus = { label: string; tone: "amber" | "neutral" };

export type Board = {
  changed: boolean;
  columns: StepColumn[];
  /** How long the lesson runs and how many steps it has. */
  duration: string;
  /** The parts written from a step that has since changed, as "1 part" or "3 parts". */
  outOfDate: string;
  /** A draft plan's change can be undone; an approved plan is changed by asking again. */
  planIsDraft: boolean;
  /** Review is the next thing to do while the plan is a draft and nothing waits on a change. */
  reviewVariant: "default" | "outline";
  rows: RowView[];
  status: PlanStatus;
  /** The message that asks the agent to rewrite exactly those parts, so it has nothing to ask back. */
  updateRequest: string;
};

/** The plan while the agent writes it: the steps so far, and how much of it is still to come. */
export type WritingPlan = {
  columns: StepColumn[];
  kind: "writing";
  /** How many parts of the plan are in, out of how many. */
  progress: string;
  status: PlanStatus;
};

export type BoardView = (Board & { kind: "board" }) | WritingPlan | { kind: "loading" } | { kind: "noPlan" };

const LESSON_WIDE = "lesson";

const INTRO = /intro|open|start|entry/;
const CHECK = /eval|check|assess|quiz/;
const CLOSE = /conclu|summar|close|plenary|review/;

function namedStep(kind: string): null | string {
  if (INTRO.test(kind)) {
    return "Intro";
  }
  if (CHECK.test(kind)) {
    return "Check";
  }
  return CLOSE.test(kind) ? "Close" : null;
}

/** Each step's place in the lesson: the opening and the checks are named, the steps between are counted. */
export function stepLabels(kinds: readonly string[]): string[] {
  let counted = 0;
  return kinds.map((kind) => {
    const named = namedStep(kind.toLowerCase());
    if (named !== null) {
      return named;
    }
    counted += 1;
    return `Step ${counted}`;
  });
}

export const minutesText = (minutes: null | number): null | string => (minutes === null ? null : `${minutes} min`);

/** How long the lesson is and how many steps it has: `40 min · 4 steps`. */
export function lessonLength(minutes: null | number, steps: number): string {
  const count = `${steps} ${steps === 1 ? "step" : "steps"}`;
  return minutes === null ? count : `${minutes} min · ${count}`;
}

function planStatus(board: LessonBoard, approved: boolean): PlanStatus {
  if (board.changed_steps.length > 0) {
    return { label: "Materials out of date", tone: "amber" };
  }
  return { label: approved ? "Approved" : "Draft plan", tone: "neutral" };
}

const WRITING_STATUS: PlanStatus = { label: "Writing the plan", tone: "neutral" };

const sideText = (time: null | string, edited: boolean): null | string =>
  edited ? ["Edited", time].filter((part) => part !== null).join(" · ") : time;

function columnOf(step: BoardStep, label: string, changed: ReadonlySet<string>): StepColumn {
  const time = minutesText(step.minutes);
  const edited = changed.has(step.step_id);
  return {
    id: step.step_id,
    label,
    title: step.title ?? label,
    summary: step.summary,
    time,
    side: sideText(time, edited),
    changed: edited,
  };
}

const slidesText = (count: null | number): null | string => (count === null ? null : `${count} slides`);

function cellView(cell: BoardCell | undefined, changed: boolean): CellView {
  if (cell === undefined) {
    return { kind: "none" };
  }
  switch (cell.state) {
    case "done": {
      const lines = cell.lines.map(readableMath);
      return {
        kind: "done",
        look: cell.count === null ? "text" : "slides",
        title: cell.title,
        lines,
        inOneLine: lines.join(" · "),
        count: cell.count,
        countText: slidesText(cell.count),
        changed,
      };
    }
    case "waiting":
      return { kind: "waiting" };
    case "writing":
      return { kind: "writing" };
    default:
      return assertNever(cell.state);
  }
}

function rowView(row: BoardRow, columns: readonly StepColumn[]): RowView {
  return {
    type: row.type,
    label: row.label,
    count: row.count,
    contentId: row.content_id,
    version: row.version,
    cells: columns.map((column) => ({
      stepId: column.id,
      cell: cellView(row.cells[column.id], column.changed),
    })),
    lessonWide: LESSON_WIDE in row.cells ? cellView(row.cells[LESSON_WIDE], false) : null,
  };
}

function writingView(drafting: DraftingPlan): WritingPlan {
  const labels = stepLabels(drafting.steps.map(() => "core"));
  const columns = drafting.steps.map((step, index) => ({
    id: `drafting-${index}`,
    label: labels[index] ?? "Step",
    title: step.title,
    summary: null,
    time: minutesText(step.minutes),
    side: minutesText(step.minutes),
    changed: false,
  }));
  return {
    kind: "writing",
    columns,
    progress: `${drafting.written} of ${drafting.total} parts`,
    status: WRITING_STATUS,
  };
}

const partsText = (count: number): string => `${count} ${count === 1 ? "part" : "parts"}`;

function outOfDateParts(rows: readonly RowView[]): number {
  return rows.flatMap((row) => row.cells).filter(({ cell }) => cell.kind === "done" && cell.changed).length;
}

function staleSteps(row: RowView, columns: readonly StepColumn[]): string[] {
  return row.cells.flatMap(({ cell, stepId }) =>
    cell.kind === "done" && cell.changed ? [columns.find((column) => column.id === stepId)?.title ?? stepId] : [],
  );
}

/** One line for each material with parts to rewrite: its name, then the steps whose parts they are. */
function updateRequestOf(rows: readonly RowView[], columns: readonly StepColumn[]): string {
  const lines = rows.flatMap((row) => {
    const steps = staleSteps(row, columns);
    return steps.length === 0 ? [] : [`- ${row.label}: ${steps.join("; ")}`];
  });
  return [
    "The plan changed. Rewrite these parts to follow it, and save each material when its parts are done. Do not ask which: these are the ones.",
    ...lines,
  ].join("\n");
}

/** The board as drawn: the plan's steps as columns, each material a row of cells under them. */
export function boardViewOf(board: LessonBoard | undefined): BoardView {
  if (board === undefined) {
    return { kind: "loading" };
  }
  const { plan } = board;
  if (plan === null) {
    return board.drafting ? writingView(board.drafting) : { kind: "noPlan" };
  }
  const changed = new Set(board.changed_steps);
  const labels = stepLabels(plan.steps.map((step) => step.kind));
  const columns = plan.steps.map((step, index) => columnOf(step, labels[index] ?? "Step", changed));
  const planIsDraft = plan.status === "draft";
  const rows = board.rows.map((row) => rowView(row, columns));
  return {
    kind: "board",
    outOfDate: partsText(outOfDateParts(rows)),
    updateRequest: updateRequestOf(rows, columns),
    duration: lessonLength(plan.minutes, plan.steps.length),
    status: planStatus(board, plan.status === "approved"),
    planIsDraft,
    reviewVariant: planIsDraft && changed.size === 0 ? "default" : "outline",
    changed: changed.size > 0,
    columns,
    rows,
  };
}

/** The board is worth showing once the lesson has a plan, or the agent is writing one; before that the chat has the room. */
export const boardHasLesson = (board: LessonBoard | undefined): boolean =>
  board?.plan != null || board?.drafting != null;

/**
 * The materials still to add: those offered that have no row on the board yet, not even a draft.
 * The board is the plan, so the plan is never offered on it, even while the plans list lags the board.
 */
export function stillToAdd<T extends { type: string }>(offered: readonly T[], rows: readonly { type: string }[]): T[] {
  const onBoard = new Set([PLAN_TYPE, ...rows.map((row) => row.type)]);
  return offered.filter((item) => !onBoard.has(item.type));
}

/** Each step's column is at least this wide; past that, the board scrolls sideways. */
const STEP_MIN_WIDTH = 200;

/** The narrowest the board's table may be: the materials' names, then every step at its least. */
export const boardMinWidth = (steps: number): string => `calc(7rem + ${steps * STEP_MIN_WIDTH}px)`;

/** How much there is of a material, as its row on the board counts it: `12 slides`. */
export const sizeOnBoard = (board: LessonBoard | undefined, contentId: string): null | string =>
  board?.rows.find((row) => row.content_id === contentId)?.count ?? null;
