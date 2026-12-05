import { Stack } from "@/shared/components/ui/Layout";
import { ErrorText } from "@/shared/components/ui/Text";
import { WorkspacePage } from "@/shared/components/workspace/WorkspacePage";

import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";

import { type PlanDecisions, useLoadedPlan } from "../hooks/useLoadedPlan";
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
  generator: PlanDecisions;
  plan: PlanGenerationResponse;
  planId: string;
}) {
  const loaded = useLoadedPlan(planId, plan, generator);
  return (
    <WorkspacePage panel={<LoadedPlanPanel loaded={loaded} plan={plan} />}>
      <Stack gap={6}>
        <StandingNotice plan={plan} standing={loaded.standing} />
        <PlanHeader menu={loaded.menu} sessionPlan={plan.session_plan} onEdit={loaded.onEdit} />
        <LoadedPlanBanner loaded={loaded} />
        {loaded.approveError && <ErrorText>{loaded.approveError.message}</ErrorText>}
        <PlanBody
          interaction={loaded.interaction}
          lastChange={loaded.lastChange}
          manualEdit={loaded.manualEdit}
          plan={plan}
        />
        <LoadedPlanBubble loaded={loaded} />
        <PlanHistory plan={plan} />
        <LoadedPlanWithdraw loaded={loaded} plan={plan} />
      </Stack>
    </WorkspacePage>
  );
}
