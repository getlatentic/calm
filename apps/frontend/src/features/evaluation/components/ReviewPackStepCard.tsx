import { ContentBlockRenderer } from "@calm/react";

import { stepBlockKey } from "../services/reviewPackView";
import { EvaluationReviewPackStep } from "../types";
import { EmptyStep, StepBlock, StepBlocks, StepHeader } from "./ReviewPackParts";

type ReviewPackStepCardProps = {
  anchorId?: string;
  step: EvaluationReviewPackStep;
  tone?: "base" | "candidate";
};

const toneClassName = {
  base: "bg-stone-50",
  candidate: "bg-white",
} as const;

/** Renders one read-only review-pack step with its learner-facing blocks. */
export function ReviewPackStepCard({
  step,
  tone = "candidate",
  anchorId,
}: ReviewPackStepCardProps) {
  const blocks = step.blocks ?? [];
  const hasBlocks = blocks.length > 0;
  const isEmpty = !hasBlocks;
  const title = step.title ?? "Untitled section";

  return (
    <article
      className={`rounded-none border border-border p-5 ${toneClassName[tone]}`}
      id={anchorId}
    >
      <StepHeader minutes={step.estimated_minutes} title={title} />
      {hasBlocks && (
        <StepBlocks>
          {blocks.map((block, index) => (
            <StepBlock key={stepBlockKey(step.step_id, block, index)}>
              <ContentBlockRenderer block={block} />
            </StepBlock>
          ))}
        </StepBlocks>
      )}
      {isEmpty && <EmptyStep />}
    </article>
  );
}
