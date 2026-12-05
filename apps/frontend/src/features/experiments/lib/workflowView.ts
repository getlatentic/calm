import { formatRelativeTime } from "@/shared/utils/relativeTime";

import type { WorkflowItem, WorkflowPhase, WorkflowStatusKind, WorkflowSummary } from "./workflow";

const DEFAULT_ACTION_LABEL = "Open";
const PERCENT = 100;
const COMPLETE_COUNT_CLASS = "text-emerald-700";
const OPEN_COUNT_CLASS = "text-primary";

export type WorkflowRowView = {
  actionLabel: string;
  /** A done row's action previews what was produced; every other row's action is the next step. */
  actionVariant: "preview" | "primary";
  detail: null | string;
  id: string;
  label: string;
  /** Where the row leads, or null when it is plain text. */
  linkHref: null | string;
  status: WorkflowStatusKind;
};

export type WorkflowPhaseView = {
  countClass: string;
  description: null | string;
  done: number;
  id: string;
  rows: WorkflowRowView[];
  /** A finished phase starts collapsed. */
  startsOpen: boolean;
  title: string;
  total: number;
};

export type WorkflowProgress = { done: number; percent: number; total: number; };

function workflowRow(item: WorkflowItem, base: string): WorkflowRowView {
  const bits = [item.count, formatRelativeTime(item.timestamp), item.reason].filter(Boolean);
  return {
    id: item.id,
    label: item.label,
    status: item.status,
    detail: bits.length ? bits.join(" · ") : null,
    linkHref: item.href ? base + item.href : null,
    actionLabel: item.action_label ?? DEFAULT_ACTION_LABEL,
    actionVariant: item.status === "done" ? "preview" : "primary",
  };
}

/** One phase with its rows and how many of them are done. */
export function workflowPhaseView(phase: WorkflowPhase, base: string): WorkflowPhaseView {
  const done = phase.items.filter((item) => item.status === "done").length;
  const total = phase.items.length;
  return {
    id: phase.id,
    title: phase.title,
    description: phase.description ?? null,
    rows: phase.items.map((item) => workflowRow(item, base)),
    done,
    total,
    startsOpen: done !== total,
    countClass: done === total ? COMPLETE_COUNT_CLASS : OPEN_COUNT_CLASS,
  };
}

/** The backend's rollup when it has one; else counted from the phases. */
export function workflowProgress(
  phases: readonly WorkflowPhase[],
  summary: undefined | WorkflowSummary,
): WorkflowProgress {
  const total = summary?.total ?? phases.reduce((sum, phase) => sum + phase.items.length, 0);
  const done =
    summary?.done ??
    phases.flatMap((phase) => phase.items).filter((item) => item.status === "done").length;
  const percent = summary?.pct ?? (total === 0 ? 0 : Math.round((done / total) * PERCENT));
  return { done, total, percent };
}
