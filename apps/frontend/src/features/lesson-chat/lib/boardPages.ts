import type { BoardPlan } from "../api/board";
import type { Board, CellView, RowView, StepColumn } from "./boardView";

import { minutesText, stepLabels } from "./boardView";

/** One material's part on the step a phone shows, headed by its name and, for slides, how many: `Slides · 4`. */
export type StepPart = { cell: CellView; heading: string; row: RowView };

function partHeading(row: RowView, cell: CellView): string {
  return cell.kind === "done" && cell.count !== null ? `${row.label} · ${cell.count}` : row.label;
}

/** A step in the row a phone jumps between steps by: Intro, 1, 2, Check. */
export type StepJump = { current: boolean; id: string; label: string; title: string };

/** What a phone shows of the board: one step, where it falls, and each material's part for it. */
export type StepPage = {
  column: StepColumn;
  /** The first step has nothing before it, the last nothing after. */
  isFirst: boolean;
  isLast: boolean;
  jumps: StepJump[];
  parts: StepPart[];
  /** Where the step falls and how long it runs: "2 of 4 · 15 min". */
  where: string;
};

function whereText(index: number, total: number, time: null | string): string {
  const place = `${index + 1} of ${total}`;
  return time === null ? place : `${place} · ${time}`;
}

/** The step at ``at``, kept inside the plan when the plan has fewer steps than it once had. */
export function stepPage(board: Board, at: number): null | StepPage {
  if (board.columns.length === 0) {
    return null;
  }
  const last = board.columns.length - 1;
  const index = Math.min(Math.max(at, 0), last);
  return {
    column: board.columns[index],
    isFirst: index === 0,
    isLast: index === last,
    jumps: board.columns.map((column, position) => ({
      id: column.id,
      label: column.label.replace(/^Step /, ""),
      title: column.title,
      current: position === index,
    })),
    parts: board.rows.map((row) => {
      const cell = row.lessonWide ?? row.cells[index].cell;
      return { row, cell, heading: partHeading(row, cell) };
    }),
    where: whereText(index, board.columns.length, board.columns[index].time),
  };
}

export type ReviewStep = { detail: null | string; heading: string; id: string; title: string };

/** The plan as read before approving it: each step with its place, its time and what it does. */
export type PlanReading = {
  approved: boolean;
  objective: null | string;
  steps: ReviewStep[];
  stepsHeading: string;
  title: string;
};

const withTime = (label: string, minutes: null | number): string => {
  const time = minutesText(minutes);
  return time === null ? label : `${label} · ${time}`;
};

export function planReading(plan: BoardPlan): PlanReading {
  const labels = stepLabels(plan.steps.map((step) => step.kind));
  return {
    title: plan.title ?? "This lesson",
    objective: plan.objective,
    approved: plan.status === "approved",
    stepsHeading: withTime("Teaching steps", plan.minutes),
    steps: plan.steps.map((step, index) => {
      const label = labels[index] ?? "Step";
      return {
        id: step.step_id,
        heading: withTime(label, step.minutes),
        title: step.title ?? label,
        detail: step.detail,
      };
    }),
  };
}
