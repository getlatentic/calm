import type { PlanState } from "./notMade";

/** Approved when a plan version is approved, a draft while one waits for review, none without a plan. */
export function planStateOf(approvedVersionId: string | null, hasLivePlan: boolean): PlanState {
  if (approvedVersionId) return "approved";
  return hasLivePlan ? "draft" : "none";
}
