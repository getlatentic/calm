/** Where a lesson's chat stands: nothing asked yet, the agent writing, the plan written, or a draft that failed. */
export type ChatPhase = "idle" | "writing" | "done" | "failed";

/** A plan that is being written outranks one already there; a failure shows only when no plan is. */
export function chatPhase({ writing, hasPlan, failed }: { writing: boolean; hasPlan: boolean; failed: boolean }): ChatPhase {
  if (writing) return "writing";
  if (hasPlan) return "done";
  return failed ? "failed" : "idle";
}
