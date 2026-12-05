import type { ExperimentConditionRun } from "./experiments";
import { runSucceeded } from "./conditionRuns";

/** Conditions whose pack has a dedicated researcher preview route. */
const PREVIEWABLE = new Set(["C0", "C1", "C2", "C3"]);

export type BadgeVariant = "destructive" | "success" | "default" | "secondary";

export type ConditionGridRow = {
  run: ExperimentConditionRun;
  code: string;
  failed: boolean;
  isC4: boolean;
  badge: { variant: BadgeVariant; label: string };
  previewHref: string | null;
  artefactId: string | null;
};

/** A run's status as a badge: failed, finished, or still to do (running, queued, at the teacher's gate). */
function statusVariant(status: string, gated: boolean): BadgeVariant {
  const value = status.toLowerCase();
  if (gated || value.includes("run") || value.includes("queue")) return "default";
  if (value.includes("fail")) return "destructive";
  if (value.includes("succeed") || value.includes("complete")) return "success";
  return "secondary";
}

function badgeLabel(status: string, isC4: boolean, atTheGate: boolean, c4Approved: boolean): string {
  if (atTheGate) return "Teacher gate";
  return isC4 && c4Approved ? "Teacher approved" : status;
}

/** One run per code: the succeeded one (a condition with a valid pack is done), else the latest. */
function runPerCondition(runs: readonly ExperimentConditionRun[]): ExperimentConditionRun[] {
  const byCode = new Map<string, ExperimentConditionRun>();
  runs.forEach((run) => {
    const existing = byCode.get(run.condition_code);
    if (!existing || runSucceeded(run.status) || !runSucceeded(existing.status)) {
      byCode.set(run.condition_code, run);
    }
  });
  return [...byCode.values()].sort((a, b) => a.condition_code.localeCompare(b.condition_code));
}

const drawQuery = (draw?: number): string => (draw ? `?draw=${draw}` : "");

function toRow(
  run: ExperimentConditionRun,
  context: { experimentBaseHref: string; draw?: number; c4Approved: boolean },
): ConditionGridRow {
  const code = run.condition_code;
  const isC4 = code.toUpperCase() === "C4";
  const failed = run.status.toLowerCase().includes("fail");
  const atTheGate = isC4 && !failed && !context.c4Approved;
  const previewHref = PREVIEWABLE.has(code.toUpperCase())
    ? `${context.experimentBaseHref}/${code.toLowerCase()}${drawQuery(context.draw)}`
    : null;
  return {
    run,
    code,
    failed,
    isC4,
    badge: {
      variant: statusVariant(run.status, atTheGate),
      label: badgeLabel(run.status, isC4, atTheGate, context.c4Approved),
    },
    previewHref,
    artefactId: run.artefact_id ?? null,
  };
}

/** The condition table's rows, one per condition code, in code order. */
export function conditionGridRows(
  runs: readonly ExperimentConditionRun[],
  context: { experimentBaseHref: string; draw?: number; c4Approved: boolean },
): ConditionGridRow[] {
  return runPerCondition(runs).map((run) => toRow(run, context));
}
