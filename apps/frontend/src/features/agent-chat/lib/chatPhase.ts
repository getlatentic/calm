import type { JobStatus } from "@/shared/api/jobs";

/** How the last draft ended without a plan: it failed, or she stopped it. */
export type DraftEnd = "failed" | "stopped";

/**
 * Where a lesson's chat stands: nothing asked yet, the agent writing, the plan written, or a draft
 * that failed or was stopped.
 */
export type ChatPhase = "done" | "idle" | "writing" | DraftEnd;

/** A plan that is being written outranks one already there; how a draft ended shows only when no plan is. */
export function chatPhase({
  writing,
  hasPlan,
  ended,
}: {
  ended: DraftEnd | null;
  hasPlan: boolean;
  writing: boolean;
}): ChatPhase {
  if (writing) {
    return "writing";
  }
  if (hasPlan) {
    return "done";
  }
  return ended ?? "idle";
}

/** A request that waited on a stopped job fails with this reason. */
const CANCELLED = '{"detail":"job_cancelled"}';

/**
 * How the last draft ended, if it ended without a plan. This page's own request speaks first, since
 * it is the latest thing she did; else the state of the latest draft job, which a reload still finds.
 */
export function draftEnd(jobState: JobStatus["state"] | null, requestError: Error | null): DraftEnd | null {
  if (requestError) {
    return requestError.message === CANCELLED ? "stopped" : "failed";
  }
  if (jobState === "cancelled") {
    return "stopped";
  }
  if (jobState === "failed") {
    return "failed";
  }
  return null;
}
