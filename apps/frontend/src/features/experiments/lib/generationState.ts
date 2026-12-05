import { assertNever } from "@/shared/lib/assertNever";

import type { ExperimentExecution, ExperimentReadiness, Hypothesis } from "./experiments";

import { runSucceeded } from "./conditionRuns";

/** Where a started generation stands; exactly one of these holds. */
export type ExecutionView =
  | { failedConditions: string[]; kind: "partial" }
  | { kind: "failed" }
  | { kind: "other"; status: string }
  | { kind: "running" }
  | { kind: "succeeded" };

/** A hypothesis that has no execution yet, or one that has. */
export type GenerationView = ExecutionView | { kind: "none" };

export type Tone = "bad" | "neutral" | "ok";

const IN_FLIGHT_STATUS = /queue|run|pending|created/i;

/**
 * H1's C0–C3 generate with the teacher's class revision note, so the researcher
 * lab only reports them; H2 is the one the researcher launches.
 */
export function teacherOwns(hypothesis: Hypothesis): boolean {
  return hypothesis === "H1";
}

/** H1 produces C0–C3 (C4 is C3's pack under teacher review, not a fifth generation). */
export function conditionLabelOf(hypothesis: Hypothesis): string {
  return hypothesis === "H1" ? "C0–C3" : "P0 / P1";
}

/** Why generation can't run yet; null when it can. */
export function blockedReason(hypothesis: Hypothesis, readiness: ExperimentReadiness): null | string {
  if (hypothesis === "H1") {
    return readiness.h1_ready ? null : "Approve the lesson baseline first.";
  }
  if (!readiness.h2_base_approved) {
    return "Run H1 first: H2 personalises its first draw's C3 pack.";
  }
  if (!readiness.learner_evidence_ready) {
    return "Collect learner evidence first.";
  }
  return null;
}

/**
 * Reads the latest execution through its conditions as well as its status: a stale
 * `failed` status (after a re-dispatch) must not hide packs that did succeed, and a
 * failed run whose cause is specific conditions is recovered per condition.
 */
export function readExecution(latest: ExperimentExecution, failedConditions: readonly string[]): ExecutionView {
  const { status } = latest;
  const inFlight = IN_FLIGHT_STATUS.test(status);
  const anyConditionSucceeded = (latest.condition_runs ?? []).some((run) => runSucceeded(run.status));
  if (status === "succeeded" || (!inFlight && anyConditionSucceeded && failedConditions.length === 0)) {
    return { kind: "succeeded" };
  }
  if (inFlight) {
    return { kind: "running" };
  }
  if (status === "failed") {
    return failedConditions.length > 0
      ? { kind: "partial", failedConditions: [...failedConditions] }
      : { kind: "failed" };
  }
  return { kind: "other", status };
}

/** The header's state text and its tone. */
export function describeGeneration(view: GenerationView, hypothesis: Hypothesis): { label: string; tone: Tone } {
  const conditions = conditionLabelOf(hypothesis);
  switch (view.kind) {
    case "failed":
      return { label: "Generation failed", tone: "bad" };
    case "none":
      return { label: teacherOwns(hypothesis) ? "Awaiting the teacher" : "Not generated yet", tone: "neutral" };
    case "other":
      return { label: view.status, tone: "neutral" };
    case "partial":
      return { label: `${view.failedConditions.join(", ")} failed`, tone: "bad" };
    case "running":
      return { label: `Generating ${conditions}…`, tone: "neutral" };
    case "succeeded":
      return { label: `${conditions} generated`, tone: "ok" };
    default:
      return assertNever(view);
  }
}
