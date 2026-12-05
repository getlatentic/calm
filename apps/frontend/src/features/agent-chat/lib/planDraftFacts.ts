import type { PlanVersionSummary } from "@/features/lesson-plan/hooks/useSessionPlans";
import type { JobStatus } from "@/shared/api/jobs";

/** Why the plan did not get written: this page's own request speaks first, else the draft job that failed. */
export function draftFailure<RequestError>(
  requestError: null | RequestError | undefined,
  job: JobStatus | null,
): null | RequestError | string {
  return requestError ?? (job?.state === "failed" ? job.error : null);
}

/** How far the outline has been written, as a share; none while there is no outline. */
export function outlineProgress(
  outline: null | { total: number; written: number },
): null | { done: number; total: number } {
  return outline ? { done: outline.written, total: outline.total } : null;
}

/** The plan a lesson's chat is about: its draft or approved version, if either exists. */
export function liveVersionOf(versions: PlanVersionSummary[] | undefined): null | PlanVersionSummary {
  return (versions ?? []).find((plan) => plan.status === "draft" || plan.status === "approved") ?? null;
}
