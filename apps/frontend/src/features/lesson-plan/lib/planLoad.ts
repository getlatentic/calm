import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";

export type PlanLoad =
  { kind: "failed" } | { kind: "loading" } | { kind: "missing" } | { kind: "ready"; plan: PlanGenerationResponse };

/** A plan that is there is shown; otherwise why not: the server failed, it is still coming, or there is none. */
export function planLoadOf(
  plan: null | PlanGenerationResponse | undefined,
  loadFailed: boolean,
  isFetching: boolean,
): PlanLoad {
  if (plan) {
    return { kind: "ready", plan };
  }
  if (loadFailed) {
    return { kind: "failed" };
  }
  return isFetching ? { kind: "loading" } : { kind: "missing" };
}
