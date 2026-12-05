import type { DraftEnd } from "./chatPhase";

type Progress = null | { done: number; total: number };

/** The progress bar's numbers; null when the agent does not say how far it has come. */
export function workBar(progress: Progress): null | { done: number; share: number; total: number } {
  if (!progress || progress.total <= 0) {
    return null;
  }
  return { done: progress.done, total: progress.total, share: Math.min(1, progress.done / progress.total) };
}

type Making = { doing: string; noun: string; verb: "make" | "write" };

/** What a draft that ended with nothing saved says: its role for a screen reader, its tone and its title. */
export function endedFacts(ended: DraftEnd, making: Making) {
  if (ended === "failed") {
    return { failed: true, role: "alert", tone: "alert", title: `Couldn't ${making.verb} the ${making.noun}` } as const;
  }
  return { failed: false, role: "status", tone: "muted", title: `Stopped ${making.doing} the ${making.noun}` } as const;
}

/** What the made material's head says about its state. */
export function madeStateText(approved: boolean): string {
  return approved ? "Approved" : "Draft · read it, then approve";
}
