import { ContentBlockRenderer } from "@calm/react";

import type { ReviewLessonPlan } from "../api/lessonPlan";

import { compareViewOf } from "../lib/planCompareRows";
import { ObjectivesCard, PlanHeading, PlanLayout, StepBlocks, StepCard } from "./PlanCompareParts";

/**
 * The authored lesson plan, rendered read-only for side-by-side comparison with
 * the generated revision note — so the teacher can judge how faithfully the note
 * reflects what they planned to teach before accepting it.
 */
export function LessonPlanComparePanel({ plan }: { plan: ReviewLessonPlan }) {
  const view = compareViewOf(plan);
  return (
    <PlanLayout>
      <PlanHeading title={view.title} />

      {view.hasObjectives && <ObjectivesCard objectives={view.objectives} />}

      {view.steps.map((step) => (
        <StepCard key={step.key} kind={step.kind} title={step.title}>
          {step.hasBlocks && (
            <StepBlocks>
              {step.blocks.map(({ key, block }) => (
                <ContentBlockRenderer key={key} block={block} />
              ))}
            </StepBlocks>
          )}
        </StepCard>
      ))}
    </PlanLayout>
  );
}
