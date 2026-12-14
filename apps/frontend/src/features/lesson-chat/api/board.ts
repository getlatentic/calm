import { apiFetch } from "@/shared/api/client";

/** One step of the lesson plan: a column of the board. */
export type BoardStep = {
  /** Longer text for reading the plan through before approving it. */
  detail: null | string;
  kind: string;
  minutes: null | number;
  step_id: string;
  summary: null | string;
  title: null | string;
};

export type BoardPlan = {
  minutes: null | number;
  objective: null | string;
  status: "approved" | "draft";
  steps: BoardStep[];
  title: null | string;
  version_id: string;
};

/** A material's part for one plan step. */
export type BoardCell = {
  count: null | number;
  lines: string[];
  state: "done" | "waiting" | "writing";
  title: null | string;
};

/** One material made from the plan: a row of the board, its parts keyed by plan step. */
export type BoardRow = {
  /** Keyed by plan step id; `lesson` holds a part for the whole lesson. */
  cells: Record<string, BoardCell>;
  content_id: null | string;
  count: null | string;
  label: string;
  /** The plan version its parts were written from. */
  made_from: string;
  type: string;
  version: null | number;
  /** A draft of it is open now. */
  writing: boolean;
};

/** A step the agent has written into a plan that is not saved yet. */
export type DraftingStep = { minutes: null | number; title: string };

/** The plan as far as the agent has written it; its parts come in one at a time. */
export type DraftingPlan = {
  objectives: string[];
  steps: DraftingStep[];
  total: number;
  written: number;
};

export type LessonBoard = {
  /** Steps that differ between the plan the rows were written from and the plan as it is now. */
  changed_steps: string[];
  /** Set while the plan is being written and has no version yet. */
  drafting: DraftingPlan | null;
  plan: BoardPlan | null;
  rows: BoardRow[];
};

/** Refreshed whenever a chat's agent finishes a tool, so the board fills in as it works. */
export const LESSON_BOARD = "lessonBoard";

export const lessonBoardKey = (lessonId: string) => [LESSON_BOARD, lessonId] as const;

export const getLessonBoard = (lessonId: string): Promise<LessonBoard> =>
  apiFetch<LessonBoard>(`/lessons/${encodeURIComponent(lessonId)}/board`);
