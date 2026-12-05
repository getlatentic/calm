import type { ExperimentSummary } from "./experiments";

/** The plan is accepted (frozen) once it exists and has an approver. */
const planAccepted = (experiment: ExperimentSummary): boolean =>
  Boolean(experiment.plan_version_id && experiment.baseline_approved_by);

export type AssessmentGateView = { kind: "create" } | { kind: "hidden" } | { kind: "send" };

/** Nothing before the plan is accepted or after the assessment is sent; else create, then send. */
export function resolveAssessmentGate(
  experiment: ExperimentSummary,
  assessment: { ready: boolean; sent: boolean },
): AssessmentGateView {
  if (!planAccepted(experiment) || assessment.sent) {
    return { kind: "hidden" };
  }
  return assessment.ready ? { kind: "send" } : { kind: "create" };
}

export type LessonNoteGateView = { kind: "create" } | { kind: "hidden" } | { kind: "review"; noteId: string };

/** Nothing until the plan is accepted or once the note is; else create it, then review it. */
export function resolveLessonNoteGate(experiment: ExperimentSummary): LessonNoteGateView {
  const { readiness } = experiment;
  if (!experiment.plan_version_id || !experiment.baseline_approved_by) {
    return { kind: "hidden" };
  }
  if (readiness.lesson_note_approved) {
    return { kind: "hidden" };
  }
  const noteId = readiness.lesson_note_artefact_id;
  return noteId ? { kind: "review", noteId } : { kind: "create" };
}

/** A failed last attempt is not "preparing": the teacher must be offered the build again. */
function lastBuildFailed(experiment: ExperimentSummary): boolean {
  return /fail/i.test(experiment.h1_summary.latest_execution_status ?? "");
}

/** The class revision note's build is running: started, not failed, not yet ready. */
export function basePackBuilding(experiment: ExperimentSummary): boolean {
  return (
    experiment.h1_summary.execution_count > 0 && !lastBuildFailed(experiment) && !experiment.readiness.base_pack_ready
  );
}

export type BasePackGateView =
  | { artefactId: string; kind: "review" }
  | { failed: boolean; kind: "create" }
  | { kind: "hidden" }
  | { kind: "preparing" };

/** Create (or re-create) the note, wait for the build, then review it; nothing once accepted. */
export function resolveBasePackGate(experiment: ExperimentSummary): BasePackGateView {
  const { readiness } = experiment;
  if (!planAccepted(experiment) || !readiness.lesson_note_approved || readiness.base_pack_approved) {
    return { kind: "hidden" };
  }
  const buildStarted = experiment.h1_summary.execution_count > 0;
  const failed = lastBuildFailed(experiment);
  if (!readiness.base_pack_ready && (!buildStarted || failed)) {
    return { kind: "create", failed };
  }
  if (!readiness.base_pack_ready || !readiness.base_pack_artefact_id) {
    return { kind: "preparing" };
  }
  return { kind: "review", artefactId: readiness.base_pack_artefact_id };
}

export type PlanGateView =
  { kind: "author" } | { kind: "draftToAccept" } | { kind: "draftToReview" } | { kind: "hidden" };

/** Author the plan, then read the draft (on its review page, or accept it here); hidden once accepted. */
export function resolvePlanGate(input: {
  baselineApprovedBy: null | string | undefined;
  navigateToReviewOnAuthor: boolean;
  planVersionId: null | string | undefined;
}): PlanGateView {
  if (input.planVersionId && input.baselineApprovedBy) {
    return { kind: "hidden" };
  }
  if (!input.planVersionId) {
    return { kind: "author" };
  }
  return input.navigateToReviewOnAuthor ? { kind: "draftToReview" } : { kind: "draftToAccept" };
}
