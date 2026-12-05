import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";

export type PlanLoad =
  | { kind: "ready"; plan: PlanGenerationResponse }
  | { kind: "failed" }
  | { kind: "loading" }
  | { kind: "missing" };

/** A plan that is there is shown; otherwise why not: the server failed, it is still coming, or there is none. */
export function planLoadOf(
  plan: PlanGenerationResponse | null | undefined,
  loadFailed: boolean,
  isFetching: boolean,
): PlanLoad {
  if (plan) return { kind: "ready", plan };
  if (loadFailed) return { kind: "failed" };
  return isFetching ? { kind: "loading" } : { kind: "missing" };
}
