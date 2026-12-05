import { ExplanationBlock } from "@calm/react";
import type { ContentBlock, LessonStepStructured } from "@calm/react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/components/ui/collapsible";

import { blockKeyOf, stepFactsOf } from "../lib/stepFacts";
import { BlockView } from "./PlanParts";
import {
  ActivityColumns,
  ActivityPoints,
  StepContentBox,
  StepTrigger,
} from "./StepRowParts";

const rowClass = (mark?: "changed" | "revising") =>
  `group border-t border-border first:border-t-0 ${
    mark === "revising" ? "outline outline-2 -outline-offset-2 outline-primary" : ""
  }`;

/** What a step row shows: the step, its number, its share of the lesson and whether the agent touched it. */
export type StepRowView = {
  step: LessonStepStructured;
  number: number;
  /** The step's share of the lesson, in percent. */
  share: number;
  /** The agent changed this step, or is changing it now. */
  mark?: "changed" | "revising";
};

/** What the step holds when it is open: who does what, and the lesson content. */
function StepBody({ step, facts }: { step: LessonStepStructured; facts: ReturnType<typeof stepFactsOf> }) {
  return (
    <CollapsibleContent className="flex flex-col gap-4 px-4 pb-5 pl-12">
      <ActivityColumns>
        <ActivityPoints label="Teacher" items={facts.teacher} />
        <ActivityPoints label="Students" items={facts.students} />
      </ActivityColumns>
      {facts.hasContent && (
        <Collapsible>
          <CollapsibleTrigger className="cursor-pointer text-left text-xs font-semibold text-muted-foreground hover:text-foreground">
            Lesson content for this step
          </CollapsibleTrigger>
          <CollapsibleContent>
            <StepContentBox>
              {facts.hasNarrative && (
                <ExplanationBlock
                  block={{
                    id: `${step.step_id}-content`,
                    type: "explanation",
                    content: facts.narrative,
                  }}
                />
              )}
              {facts.blocks.map((block: ContentBlock, at: number) => (
                <BlockView key={blockKeyOf(block, at)} block={block} />
              ))}
            </StepContentBox>
          </CollapsibleContent>
        </Collapsible>
      )}
    </CollapsibleContent>
  );
}

/** One step as a row that opens: its length and share of the lesson show closed; its activities and content show open. */
export function PlanStepRow({
  row,
  open,
  onToggle,
}: {
  row: StepRowView;
  open: boolean;
  onToggle: (open: boolean) => void;
}) {
  const { step, number, share, mark } = row;
  const facts = stepFactsOf(step);

  return (
    <Collapsible
      id={`step-${step.step_id}`}
      data-step-id={step.step_id}
      open={open}
      onOpenChange={onToggle}
      className={rowClass(mark)}
    >
      <StepTrigger
        number={number}
        title={step.title}
        mark={mark}
        share={share}
        minutes={facts.minutes}
      />
      <StepBody step={step} facts={facts} />
    </Collapsible>
  );
}
