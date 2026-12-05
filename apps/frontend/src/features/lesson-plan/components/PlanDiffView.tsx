import type { ReactNode } from "react";

import { Stack } from "@/shared/components/ui/Layout";
import { Panel } from "@/shared/components/ui/Panel";
import { MutedText } from "@/shared/components/ui/Text";

import type { PlanDiff } from "../lib/planDiff";

import { isUnchanged } from "../lib/planDiff";
import { ChangeView } from "./ChangeView";

const KIND_WORD = {
  added: "Added",
  removed: "Removed",
  changed: "Changed",
} as const;

function PanelTitle({ children }: { children: ReactNode }) {
  return <h4 className="text-sm font-semibold text-foreground">{children}</h4>;
}

/** What differs between two versions of a plan: the plan's basis, then each step that changed. */
export function PlanDiffView({ diff }: { diff: PlanDiff }) {
  if (isUnchanged(diff)) {
    return <MutedText>Nothing differs between these two versions.</MutedText>;
  }
  const hasOverall = diff.overall.length > 0;
  return (
    <Stack gap={4}>
      {hasOverall && (
        <Panel>
          <PanelTitle>The plan</PanelTitle>
          {diff.overall.map((change) => (
            <ChangeView key={change.label} change={change} />
          ))}
        </Panel>
      )}
      {diff.steps.map((step) => (
        <Panel key={step.stepId}>
          <PanelTitle>
            {step.title}{" "}
            <span className="font-normal text-muted-foreground">
              · {KIND_WORD[step.kind]}
            </span>
          </PanelTitle>
          {step.changes.map((change) => (
            <ChangeView key={change.label} change={change} />
          ))}
        </Panel>
      ))}
    </Stack>
  );
}
