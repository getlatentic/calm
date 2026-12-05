import type { StatusKind } from "@/shared/components/ui/StatusMark";

import type { HomeRow } from "./lessonHome";

type RowAction = NonNullable<HomeRow["action"]>;

/** How a lesson-home line is drawn: with a make button, a link button, a chevron link, or plainly. */
export type HomeRowDrawing =
  | { kind: "create"; row: HomeRow; planVersionId: string }
  | { kind: "action"; row: HomeRow; action: RowAction }
  | { kind: "link"; row: HomeRow; href: string }
  | { kind: "plain"; row: HomeRow };

export function homeRowDrawingOf(row: HomeRow, planVersionId: string | null): HomeRowDrawing {
  if (row.create && planVersionId) return { kind: "create", row, planVersionId };
  if (row.action) return { kind: "action", row, action: row.action };
  if (row.href) return { kind: "link", row, href: row.href };
  return { kind: "plain", row };
}

/** Where the making of a material stands. */
export type MakingProgress = "writing" | "stopped" | "idle";

export function makingProgressOf(isPending: boolean, failed: boolean): MakingProgress {
  if (isPending) return "writing";
  return failed ? "stopped" : "idle";
}

const MAKING_STATUS: Record<Exclude<MakingProgress, "idle">, StatusKind> = {
  writing: "inProgress",
  stopped: "rejected",
};

const MAKING_DETAIL: Record<Exclude<MakingProgress, "idle">, string> = {
  writing: "The agent is writing it",
  stopped: "Could not finish. Nothing was saved.",
};

export function makingStatusOf(progress: MakingProgress, rowStatus: StatusKind): StatusKind {
  return progress === "idle" ? rowStatus : MAKING_STATUS[progress];
}

export function makingDetailOf(progress: MakingProgress): string | undefined {
  return progress === "idle" ? undefined : MAKING_DETAIL[progress];
}
