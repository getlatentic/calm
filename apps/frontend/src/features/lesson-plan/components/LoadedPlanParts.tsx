import { RightPanel } from "@/shared/components/workspace/RightPanel";

import type { useLoadedPlan } from "../hooks/useLoadedPlan";
import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";

import { AgentChangeBanner } from "./AgentChangeBanner";
import { PlanAgentColumn } from "./PlanAgentColumn";
import { planNeeds } from "./planNeeds";
import { SelectionBubble } from "./SelectionBubble";
import { WithdrawApproval } from "./WithdrawApproval";

type Loaded = ReturnType<typeof useLoadedPlan>;

/** Beside the plan: what waits for the teacher, and the agent. */
export function LoadedPlanPanel({ plan, loaded }: { loaded: Loaded; plan: PlanGenerationResponse }) {
  const { interaction } = loaded;
  return (
    <RightPanel
      key={plan.version_status}
      agent={
        <PlanAgentColumn
          approved={loaded.approved}
          plan={plan}
          pointing={{
            highlight: interaction.selection,
            onSent: interaction.messageSent,
            onClearHighlight: interaction.clearSelection,
            onWorkingChange: interaction.agentWorking,
          }}
        />
      }
      defaultTab={loaded.defaultTab}
      needs={planNeeds(plan, loaded.standing, loaded.deciding)}
    />
  );
}

/** What the agent's last revision changed, with the way to undo it; nothing when it has not changed the plan. */
export function LoadedPlanBanner({ loaded }: { loaded: Loaded }) {
  const { banner } = loaded;
  if (!banner) {
    return null;
  }
  return (
    <AgentChangeBanner
      diff={banner.diff}
      error={loaded.undoError}
      isUndoing={loaded.manualEdit.isPending}
      number={banner.number}
      onUndo={loaded.undo}
    />
  );
}

/** The bubble that follows the text the teacher selected. */
export function LoadedPlanBubble({ loaded }: { loaded: Loaded }) {
  const { interaction, bubbleRect } = loaded;
  if (!bubbleRect) {
    return null;
  }
  return (
    <SelectionBubble
      rect={bubbleRect}
      onAsk={interaction.askAboutSelection}
      onDismiss={interaction.hideBubble}
      onEdit={loaded.onEditSelection}
    />
  );
}

/** The form that takes an approval back; nothing until the teacher asks for it. */
export function LoadedPlanWithdraw({ plan, loaded }: { loaded: Loaded; plan: PlanGenerationResponse }) {
  if (!loaded.showWithdraw) {
    return null;
  }
  const withdrawal = {
    planVersionId: plan.version_id,
    isOpen: true,
    onClose: loaded.interaction.stopWithdrawing,
    isPending: loaded.closing.isPending,
    error: loaded.closing.error,
    onWithdraw: loaded.closing.run,
  };
  return <WithdrawApproval {...withdrawal} />;
}
