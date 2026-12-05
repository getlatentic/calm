import { useRouter } from "@/shared/router";

import type { planNeeds } from "../components/planNeeds";
import type { PlanGenerationResponse, usePlanGenerator } from "./usePlanGenerator";

import { closingError } from "../lib/closingError";
import { loadedPlanView, planMenuItems } from "../lib/loadedPlanView";
import { makePlanPath } from "../lib/planPaths";
import { standingOf } from "../lib/planStanding";
import { useLastChange } from "./useLastChange";
import { useManualEdit } from "./useManualEdit";
import { usePlanInteraction } from "./usePlanInteraction";

type Generator = ReturnType<typeof usePlanGenerator>;

/** What a loaded plan needs from the plan generator: deciding it, and closing it. */
export type PlanDecisions = Pick<
  Generator,
  "approve" | "approveError" | "close" | "closeError" | "isApproving" | "isClosing"
>;

type Deciding = Parameters<typeof planNeeds>[2];

/** Closing the plan with a reason, as the page's decision controls take it. */
function closingOf(generator: PlanDecisions, versionId: string) {
  return {
    run: (reason: string) => generator.close({ versionId, reason }),
    isPending: generator.isClosing,
    error: closingError(generator.closeError),
  };
}

/** A loaded plan's page: where the plan stands, what the teacher is doing on it, and the ways to decide it. */
export function useLoadedPlan(planId: string, plan: PlanGenerationResponse, generator: PlanDecisions) {
  const router = useRouter();
  const manualEdit = useManualEdit(planId);
  const lastChange = useLastChange(plan);
  const interaction = usePlanInteraction(plan.plan_id);
  const standing = standingOf(plan.version_status);
  const sessionId = plan.session_id;
  const closing = closingOf(generator, plan.version_id);
  const deciding: Deciding = {
    approve: () => generator.approve(plan.version_id),
    isApproving: generator.isApproving,
    closing,
    go: router.push,
  };
  const view = loadedPlanView({
    standing,
    editing: interaction.editing,
    withdrawing: interaction.withdrawing,
    lastChange,
    selection: interaction.selection,
    selectionRect: interaction.selectionRect,
  });

  return {
    ...view,
    standing,
    closing,
    deciding,
    interaction,
    manualEdit,
    lastChange,
    approveError: generator.approveError,
    undoError: manualEdit.isError ? "Couldn't undo. Nothing was changed." : null,
    undo: () => {
      if (view.banner) {
        manualEdit.mutate(view.banner.previous);
      }
    },
    onEdit: view.canEdit ? interaction.startEditing : undefined,
    onEditSelection: view.canEditSelection ? interaction.editSelection : undefined,
    menu: planMenuItems(standing, Boolean(sessionId), {
      withdraw: interaction.startWithdrawing,
      rewrite: () => {
        if (sessionId) {
          router.push(makePlanPath(sessionId));
        }
      },
    }),
  };
}
