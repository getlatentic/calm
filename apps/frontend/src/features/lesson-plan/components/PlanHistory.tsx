import { useState } from "react";

import { Button } from "@/shared/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/components/ui/collapsible";

import { usePlanVersion } from "../hooks/usePlanVersion";
import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";
import { useSessionPlans } from "../hooks/useSessionPlans";
import { diffPlans } from "../lib/planDiff";
import {
  sourceLabel,
  statusWord,
  versionsOfPlan,
  type NumberedVersion,
} from "../lib/planVersions";
import { PlanDiffView } from "./PlanDiffView";
import type { SessionPlanData } from "./SessionPlanView";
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
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">
        Version {before.number} to version {version.number}
      </p>
      <PlanDiffView
        diff={diffPlans(
          was.data.session_plan as SessionPlanData,
          after.data.session_plan as SessionPlanData,
        )}
      />
    </div>
  );
}

/** Every version of the plan, and for each one what it changed. */
export function PlanHistory({ plan }: { plan: PlanGenerationResponse }) {
  const [shown, setShown] = useState<number | null>(null);
  const summaries = useSessionPlans(plan.session_id);
  const versions = versionsOfPlan(summaries.data ?? [], plan.plan_id);
  if (versions.length < 2) return null;

  const open = versions.find((version) => version.number === shown);
  const before = open ? versions[open.number - 2] : undefined;

  return (
    <Collapsible className="text-sm">
      <CollapsibleTrigger className="cursor-pointer text-left text-base font-semibold text-foreground">
        History{" "}
        <span className="text-sm font-normal text-muted-foreground">
          · {versions.length} versions
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent>
      <ul className="mt-3 border border-border bg-card">
        {[...versions].reverse().map((version) => (
          <li
            key={version.version_id}
            className="flex items-center gap-4 border-t border-border px-4 py-3 first:border-t-0"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-semibold text-foreground">
                Version {version.number}
                {version.version_id === plan.version_id ? " · current" : ""}
              </span>
              <span className="text-xs text-muted-foreground">
                {[
                  sourceLabel(version.source_type),
                  statusWord(version.status),
                  version.created_at.slice(0, 10),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            {version.number > 1 ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  setShown(shown === version.number ? null : version.number)
                }
              >
                {shown === version.number ? "Hide changes" : "What changed"}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {open && before ? (
        <div className="mt-4">
          <WhatChanged version={open} before={before} />
        </div>
      ) : null}
      </CollapsibleContent>
    </Collapsible>
  );
}
