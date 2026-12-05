import { ExplanationBlock, LessonStepStructured } from "@calm/react";

import { blockKeyOf, stepFactsOf } from "../lib/stepFacts";
import { BlockView } from "./PlanParts";
import {
  ActivityList,
  ActivityPair,
  ActivitySide,
  StepBlocks,
  StepCardBox,
  StepCardHeader,
  StepNarrative,
} from "./StepCardParts";

/** Renders a single instructional step with its metadata and content blocks. */
export function PlanStepCard({
  step,
  index,
}: {
  index: number;
  step: LessonStepStructured;
}) {
  const facts = stepFactsOf(step);
  const kind = step.instructional_type ?? step.step_kind ?? step.type;
  const number = index + 1;

  return (
    <StepCardBox stepId={step.step_id}>
      <StepCardHeader kind={kind} minutes={facts.minutes} number={number} title={step.title} />

      {facts.hasActivities && (
        <ActivityPair>
          {facts.hasTeacher && (
            <ActivitySide ruled>
              <ActivityList activities={facts.teacher} label="Teacher Activities" />
            </ActivitySide>
          )}
          {facts.hasStudents && (
            <ActivitySide>
              <ActivityList activities={facts.students} label="Student Activities" />
            </ActivitySide>
          )}
        </ActivityPair>
      )}

      {facts.hasNarrative && (
        <StepNarrative>
          <ExplanationBlock
            block={{
              id: `${step.step_id}-content`,
              type: "explanation",
              content: facts.narrative,
            }}
          />
        </StepNarrative>
      )}

      {facts.hasBlocks && (
        <StepBlocks>
          {facts.blocks.map((block, i) => (
            <BlockView key={blockKeyOf(block, i)} block={block} />
          ))}
        </StepBlocks>
      )}
    </StepCardBox>
  );
}
