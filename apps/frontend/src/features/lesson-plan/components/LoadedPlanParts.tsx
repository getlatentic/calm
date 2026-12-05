import { RightPanel } from "@/shared/components/workspace/RightPanel";

import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";
import type { useLoadedPlan } from "../hooks/useLoadedPlan";
import { AgentChangeBanner } from "./AgentChangeBanner";
import { PlanAgentColumn } from "./PlanAgentColumn";
import { planNeeds } from "./planNeeds";
import { SelectionBubble } from "./SelectionBubble";
import { WithdrawApproval } from "./WithdrawApproval";

type Loaded = ReturnType<typeof useLoadedPlan>;

/** Beside the plan: what waits for the teacher, and the agent. */
export function LoadedPlanPanel({ plan, loaded }: { plan: PlanGenerationResponse; loaded: Loaded }) {
  const { interaction } = loaded;
  return (
    <RightPanel
      key={plan.version_status}
      defaultTab={loaded.defaultTab}
      needs={planNeeds(plan, loaded.standing, loaded.deciding)}
      agent={
        <PlanAgentColumn
          plan={plan}
          approved={loaded.approved}
          pointing={{
            highlight: interaction.selection,
            onSent: interaction.messageSent,
            onClearHighlight: interaction.clearSelection,
            onWorkingChange: interaction.agentWorking,
          }}
        />
      }
    />
  );
}

/** What the agent's last revision changed, with the way to undo it; nothing when it has not changed the plan. */
export function LoadedPlanBanner({ loaded }: { loaded: Loaded }) {
  const { banner } = loaded;
  if (!banner) return null;
  return (
    <AgentChangeBanner
      number={banner.number}
      diff={banner.diff}
      isUndoing={loaded.manualEdit.isPending}
      error={loaded.undoError}
      onUndo={loaded.undo}
    />
  );
}

/** The bubble that follows the text the teacher selected. */
export function LoadedPlanBubble({ loaded }: { loaded: Loaded }) {
  const { interaction, bubbleRect } = loaded;
  if (!bubbleRect) return null;
  return (
    <SelectionBubble
      rect={bubbleRect}
      onAsk={interaction.askAboutSelection}
      onEdit={loaded.onEditSelection}
      onDismiss={interaction.hideBubble}
    />
  );
}

/** The form that takes an approval back; nothing until the teacher asks for it. */
export function LoadedPlanWithdraw({ plan, loaded }: { plan: PlanGenerationResponse; loaded: Loaded }) {
  if (!loaded.showWithdraw) return null;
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
