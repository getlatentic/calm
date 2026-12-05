import { useState } from "react";

import { Button } from "@/shared/components/ui/button";
import { Stack } from "@/shared/components/ui/Layout";
import { RuledList } from "@/shared/components/ui/RuledList";
import { MutedText } from "@/shared/components/ui/Text";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/components/ui/collapsible";

import { usePlanVersion } from "../hooks/usePlanVersion";
import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";
import { useSessionPlans } from "../hooks/useSessionPlans";
import { diffPlans } from "../lib/planDiff";
import { historyRowsOf, openedChange } from "../lib/planHistoryRows";
import { versionsOfPlan, type NumberedVersion } from "../lib/planVersions";
import { HistoryLine } from "./HistoryParts";
import { PlanDiffView } from "./PlanDiffView";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

/** What one version changed, against the version before it. */
function WhatChanged({
  version,
  before,
}: {
  version: NumberedVersion;
  before: NumberedVersion;
}) {
  const after = usePlanVersion(version.version_id);
  const was = usePlanVersion(before.version_id);
  if (!after.data || !was.data) {
    return <ContentSkeleton label="Loading both versions" />;
  }
  return (
    <Stack gap={3}>
      <MutedText>
        Version {before.number} to version {version.number}
      </MutedText>
      <PlanDiffView
        diff={diffPlans(
          was.data.session_plan,
          after.data.session_plan,
        )}
      />
    </Stack>
  );
}

/** Every version of the plan, and for each one what it changed. */
export function PlanHistory({ plan }: { plan: PlanGenerationResponse }) {
  const [shown, setShown] = useState<number | null>(null);
  const summaries = useSessionPlans(plan.session_id);
  const versions = versionsOfPlan(summaries.data ?? [], plan.plan_id);
  if (versions.length < 2) return null;

  const rows = historyRowsOf(versions, plan.version_id, shown);
  const change = openedChange(versions, shown);

  return (
    <Collapsible className="text-sm">
      <CollapsibleTrigger className="cursor-pointer text-left text-base font-semibold text-foreground">
        History{" "}
        <span className="text-sm font-normal text-muted-foreground">
          · {versions.length} versions
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <RuledList filled className="mt-3">
          {rows.map((row) => (
            <HistoryLine
              key={row.version.version_id}
              title={row.title}
              facts={row.facts}
            >
              {row.canCompare && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setShown(row.nextShown)}
                >
                  {row.buttonLabel}
                </Button>
              )}
            </HistoryLine>
          ))}
        </RuledList>
        {change && (
          <Stack gap={1} className="mt-4">
            <WhatChanged version={change.open} before={change.before} />
          </Stack>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}
