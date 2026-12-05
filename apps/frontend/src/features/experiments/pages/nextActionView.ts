import type { WorkflowSnapshot } from "../lib/workflow";

type NextAction = NonNullable<WorkflowSnapshot["next_action"]>;

export type NextActionView =
  { attentionCount: number; kind: "pending"; next: NextAction | null } | { kind: "allClear" } | { kind: "hidden" };

/** A snapshot that arrives without an attention list has nothing to attend to. */
const attentionCount = (snapshot: { attention?: readonly unknown[] }): number => snapshot.attention?.length ?? 0;

/** What the banner above the workflow says: nothing before the snapshot loads, all clear, or the next action and how many items need attention. */
export function resolveNextAction(snapshot: undefined | WorkflowSnapshot): NextActionView {
  if (!snapshot) {
    return { kind: "hidden" };
  }
  const next = snapshot.next_action ?? null;
  const attending = attentionCount(snapshot);
  if (!next && attending === 0) {
    return { kind: "allClear" };
  }
  return { kind: "pending", next, attentionCount: attending };
}
