import type { Step } from "./steps";

import { toolLine } from "./toolLine";

/** One step on the timeline: a done or failed mark, its title, and what opens under it. */
export type StepRow = {
  failed: boolean;
  /** What the step found, or why it failed. */
  found?: string;
  id: string;
  /** What came before the step. */
  said?: string;
  state: "done" | "failed";
  title: string;
};

export function stepRow(step: Step): StepRow {
  if (step.from === "thinking") {
    return { id: step.id, state: "done", title: "Thought", said: step.text, failed: false };
  }
  return {
    id: step.id,
    state: step.failed ? "failed" : "done",
    title: `${step.failed ? "Could not: " : ""}${toolLine(step)}`,
    said: step.said,
    found: step.observed,
    failed: step.failed,
  };
}
