import { Stack } from "@/shared/components/ui/Layout";
import { ErrorText } from "@/shared/components/ui/Text";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

import { useLoadedPlan, type PlanDecisions } from "../hooks/useLoadedPlan";
import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";
import { LoadedPlanBanner, LoadedPlanBubble, LoadedPlanPanel, LoadedPlanWithdraw } from "./LoadedPlanParts";
import { StandingNotice } from "./PlanBanners";
import { PlanBody } from "./PlanBody";
import { PlanHeader } from "./PlanHeader";
import { PlanHistory } from "./PlanHistory";

/** A plan that has loaded: its document in the middle, the decision and the agent beside it. */
export function LoadedPlan({
  planId,
  plan,
  generator,
}: {
  planId: string;
  plan: PlanGenerationResponse;
  generator: PlanDecisions;
}) {
  const loaded = useLoadedPlan(planId, plan, generator);
  return (
    <WorkspacePage panel={<LoadedPlanPanel plan={plan} loaded={loaded} />}>
      <Stack gap={6}>
        <StandingNotice plan={plan} standing={loaded.standing} />
        <PlanHeader sessionPlan={plan.session_plan} menu={loaded.menu} onEdit={loaded.onEdit} />
        <LoadedPlanBanner loaded={loaded} />
        {loaded.approveError && <ErrorText>{loaded.approveError.message}</ErrorText>}
        <PlanBody plan={plan} lastChange={loaded.lastChange} interaction={loaded.interaction} manualEdit={loaded.manualEdit} />
        <LoadedPlanBubble loaded={loaded} />
        <PlanHistory plan={plan} />
        <LoadedPlanWithdraw plan={plan} loaded={loaded} />
      </Stack>
    </WorkspacePage>
  );
}
