import { Stack } from "@/shared/components/ui/Layout";
import { Overline, OverlineSection } from "@/shared/components/ui/Overline";

import type { PlanOutline } from "../hooks/useDraftingProgress";
import { TitleBar } from "./PlanParts";
import {
  WritingBadge,
  WritingSteps,
  WrittenObjectives,
  WrittenStep,
} from "./WritingParts";

/**
 * The plan being written: the objectives and steps already written, with bars where the rest will
 * come. The agent's own work is in the panel.
 */
export function PlanWriting({
  title,
  outline,
}: {
  title: string;
  outline: PlanOutline | null;
}) {
  const objectives = outline?.objectives ?? [];
  const steps = outline?.steps ?? [];
  const hasObjectives = objectives.length > 0;
  const hasSteps = steps.length > 0;
  const rows = steps.map((step, index) => ({ step, number: index + 1, key: `${index}-${step.title}` }));
  return (
    <Stack gap={5} as="section" label="Writing the plan">
      <TitleBar title={title} subtitle="Writing the plan" aside={<WritingBadge />} />
      {hasObjectives && (
        <OverlineSection label="Objectives" title="Objectives">
          <WrittenObjectives objectives={objectives} />
        </OverlineSection>
      )}
      <Stack gap={2} as="section" label="Steps">
        {hasSteps && <Overline>Steps</Overline>}
        <WritingSteps>
          {rows.map(({ step, number, key }) => (
            <WrittenStep
              key={key}
              number={number}
              title={step.title}
              minutes={step.minutes}
            />
          ))}
        </WritingSteps>
      </Stack>
    </Stack>
  );
}
