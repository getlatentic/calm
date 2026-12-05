import type { EvaluationReviewPackManifest, EvaluationReviewPackStep } from "../types";

export type ReviewPackView = {
  hasMisconceptions: boolean;
  heading: string;
  meta: string;
  misconceptions: string[];
  showNavigator: boolean;
};

export function reviewPackView(manifest: EvaluationReviewPackManifest, showStepNavigator: boolean): ReviewPackView {
  const sectionCount = manifest.steps.length;
  const meta = [
    manifest.subject,
    manifest.grade,
    manifest.term,
    manifest.week ? `Week ${manifest.week}` : null,
    `${sectionCount} section${sectionCount === 1 ? "" : "s"}`,
  ]
    .filter(Boolean)
    .join(" · ");
  const misconceptions = manifest.misconceptions ?? [];
  return {
    heading: manifest.subtopic ?? manifest.topic ?? "Review pack",
    meta: meta || "Structured review material",
    showNavigator: showStepNavigator && sectionCount > 0,
    misconceptions,
    hasMisconceptions: misconceptions.length > 0,
  };
}

/**
 * Position, never step_id: a raw id reads `objective:<lop>` for the objective-unit condition and
 * `step:<plan step id>` for the others, so exposing it in a link target would let a blinded rater
 * sort packs by condition. Pairing and provenance keep using step_id server-side.
 */
export function stepAnchor(anchorPrefix: string, index: number): string {
  return `${anchorPrefix}-section-${String(index + 1).padStart(2, "0")}`;
}

export type StepBlockItem = NonNullable<EvaluationReviewPackStep["blocks"]>[number];

export function stepBlockKey(stepId: string, block: StepBlockItem, index: number): string {
  return block.id ?? `${stepId}-${index}`;
}
