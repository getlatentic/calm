import { toolLine } from "./toolLine";
import type { Step } from "./steps";

/** One step on the timeline: a done or failed mark, its title, and what opens under it. */
export type StepRow = {
  id: string;
  state: "done" | "failed";
  title: string;
  /** What came before the step. */
  said?: string;
  /** What the step found, or why it failed. */
  found?: string;
  failed: boolean;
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
