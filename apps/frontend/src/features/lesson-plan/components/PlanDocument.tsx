import { Overline, OverlineSection } from "@/shared/components/ui/Overline";
import { Stack } from "@/shared/components/ui/Layout";
import { TextButton } from "@/shared/components/ui/TextButton";

import { usePlanDocument } from "../hooks/usePlanDocument";
import { PlanBasis } from "./PlanBasis";
import { BlockHeader, MarkedItem, PlanContent, PointList, StepsBox } from "./PlanParts";
import { PlanStepRow } from "./PlanStepRow";
import type { SessionPlanData } from "./SessionPlanView";

function PlanObjectivesSection({ objectives }: { objectives: string[] }) {
  if (objectives.length === 0) return null;
  return (
    <OverlineSection label="Objectives" title="Objectives">
      <PointList>
        {objectives.map((text, at) => (
          <MarkedItem key={at}>{text}</MarkedItem>
        ))}
      </PointList>
    </OverlineSection>
  );
}

/** What the lesson sets out to do, what it draws on, and its steps. */
export function PlanDocument({
  sessionPlan,
  changedStepIds,
  revisingStepId,
}: {
  sessionPlan: SessionPlanData;
  /** Steps the agent changed in the latest version. */
  changedStepIds?: ReadonlySet<string>;
  /** The step the agent is changing now. */
  revisingStepId?: string | null;
}) {
  const view = usePlanDocument(sessionPlan, revisingStepId, changedStepIds);

  return (
    <PlanContent contentRef={view.contentRef}>
      <PlanObjectivesSection objectives={view.objectives} />
      <PlanBasis sessionPlan={sessionPlan} />
      <Stack gap={2} as="section" label="Steps">
        <BlockHeader>
          <Overline>Steps</Overline>
          <TextButton tone="quiet" onClick={view.toggleAll}>
            {view.toggleAllLabel}
          </TextButton>
        </BlockHeader>
        <StepsBox>
          {view.rows.map(({ step, number, share, mark }) => (
            <PlanStepRow
              key={step.step_id}
              row={{ step, number, share, mark }}
              open={view.isOpen(step.step_id)}
              onToggle={(isOpen) => view.setStep(step.step_id, isOpen)}
            />
          ))}
        </StepsBox>
      </Stack>
    </PlanContent>
  );
}
