import { useState } from "react";

import { useManualEdit } from "@/features/lesson-plan/hooks/useManualEdit";
import {
  type PlanGenerationResponse,
  usePlanGenerator,
} from "@/features/lesson-plan/hooks/usePlanGenerator";
import { useTextSelection } from "@/features/lesson-plan/hooks/useTextSelection";
import { useRouter } from "@/shared/router";

import { useFreezeExperimentPlan } from "../hooks/useExperiments";

type SessionPlan = PlanGenerationResponse["session_plan"];

const messageOf = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

/** One draft plan being read, edited by hand or revised in chat, and accepted. */
export function usePlanReview(experimentId: string, planId: string) {
  const router = useRouter();
  const { planData, isFetching } = usePlanGenerator(planId);
  const freeze = useFreezeExperimentPlan(experimentId);
  const manualEdit = useManualEdit(planId);
  const [editing, setEditing] = useState(false);
  const { selection, clear } = useTextSelection();

  // The head version is frozen, so revisions made in chat or by hand are the ones accepted.
  const accept = async () => {
    await freeze.mutateAsync(planData?.version_id ?? null);
    router.push(`/app/experiment-plans/${experimentId}`);
  };

  const saveEdits = async (next: SessionPlan) => {
    await manualEdit.mutateAsync(next);
    setEditing(false);
  };

  return {
    planData: isFetching ? undefined : planData,
    editing,
    startEditing: () => setEditing(true),
    stopEditing: () => setEditing(false),
    selection,
    clearSelection: clear,
    accept,
    accepting: freeze.isPending,
    acceptError: freeze.isError ? messageOf(freeze.error, "Couldn't accept the plan.") : null,
    saveEdits,
    saving: manualEdit.isPending,
    saveError: manualEdit.isError ? messageOf(manualEdit.error, "Couldn't save your edits.") : null,
  };
}
