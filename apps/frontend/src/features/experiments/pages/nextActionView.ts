import type { WorkflowSnapshot } from "../lib/workflow";

type NextAction = NonNullable<WorkflowSnapshot["next_action"]>;

export type NextActionView =
  | { attentionCount: number; kind: "pending"; next: NextAction | null; }
  | { kind: "allClear" }
  | { kind: "hidden" };

/** What the banner above the workflow says: nothing before the snapshot loads, all clear, or the next action and how many items need attention. */
export function resolveNextAction(snapshot: undefined | WorkflowSnapshot): NextActionView {
  if (!snapshot) return { kind: "hidden" };
  const next = snapshot.next_action ?? null;
  const attentionCount = (snapshot.attention ?? []).length;
  if (!next && attentionCount === 0) return { kind: "allClear" };
  return { kind: "pending", next, attentionCount };
}
