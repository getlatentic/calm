/**
 * TypeScript shapes for the `/experiments/{id}/workflow` endpoint.
 *
 * Mirrors `apps/backend/src/app/domains/experiments/api/workflow_schemas.py`. The
 * derivation logic that used to live in `services/workflow.ts` has moved to
 * the Python `workflow_service.py` — this file only types the wire payload.
 */

export type WorkflowStatusKind =
  | "done"
  | "failed"
  | "in_progress"
  | "not_applicable"
  | "pending"
  | "ready";

/** One row inside a phase. */
export type WorkflowItem = {
  /**
   * Verb-specific button label (e.g. "Preview C0 pack", "Review decisions").
   *  Wire field name is snake_case to match the rest of the API surface.
   */
  action_label?: null | string;
  count?: null | string;
  /** Drill-through target relative to the experiment base path. */
  href?: null | string;
  id: string;
  label: string;
  reason?: null | string;
  status: WorkflowStatusKind;
  /** ISO datetime string of last activity for this row. */
  timestamp?: null | string;
};

/** One phase of the protocol — typically grouped 1–5 items. */
export type WorkflowPhase = {
  description?: null | string;
  id: string;
  items: WorkflowItem[];
  title: string;
};

/** Backend-computed "what should the researcher do next" suggestion. */
export type WorkflowNextAction = {
  href?: null | string;
  label: string;
};

/** Top-level rollup feeding the progress bar above the accordion. */
export type WorkflowSummary = {
  done: number;
  pct: number;
  total: number;
};

/** The complete workflow view, one HTTP round-trip. */
export type WorkflowSnapshot = {
  attention: WorkflowItem[];
  experiment_id: string;
  next_action?: null | WorkflowNextAction;
  phases: WorkflowPhase[];
  summary: WorkflowSummary;
};
