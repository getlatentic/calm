import type { JobStatus } from "@/shared/api/jobs";

/** How the last draft ended without a plan: it failed, or she stopped it. */
export type DraftEnd = "failed" | "stopped";

/**
 * Where a lesson's chat stands: nothing asked yet, the agent writing, the plan written, or a draft
 * that failed or was stopped.
 */
export type ChatPhase = "idle" | "writing" | "done" | DraftEnd;

/** A plan that is being written outranks one already there; how a draft ended shows only when no plan is. */
export function chatPhase({ writing, hasPlan, ended }: { writing: boolean; hasPlan: boolean; ended: DraftEnd | null }): ChatPhase {
  if (writing) return "writing";
  if (hasPlan) return "done";
  return ended ?? "idle";
}

/** A request that waited on a stopped job fails with this reason. */
const CANCELLED = '{"detail":"job_cancelled"}';

/**
 * How the last draft ended, if it ended without a plan. This page's own request speaks first, since
 * it is the latest thing she did; else the lesson's latest draft job, which a reload still finds.
 */
export function draftEnd(job: JobStatus | null, requestError: Error | null): DraftEnd | null {
  if (requestError) return requestError.message === CANCELLED ? "stopped" : "failed";
  if (job?.state === "cancelled") return "stopped";
  if (job?.state === "failed") return "failed";
  return null;
}
