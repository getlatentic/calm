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
  step: LessonStepStructured;
  index: number;
}) {
  const facts = stepFactsOf(step);
  const kind = step.instructional_type ?? step.step_kind ?? step.type;
  const number = index + 1;

  return (
    <StepCardBox stepId={step.step_id}>
      <StepCardHeader number={number} kind={kind} title={step.title} minutes={facts.minutes} />

      {facts.hasActivities && (
        <ActivityPair>
          {facts.hasTeacher && (
            <ActivitySide ruled>
              <ActivityList label="Teacher Activities" activities={facts.teacher} />
            </ActivitySide>
          )}
          {facts.hasStudents && (
            <ActivitySide>
              <ActivityList label="Student Activities" activities={facts.students} />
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
