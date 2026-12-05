import { useRef } from "react";

import type { SessionPlanData } from "../components/SessionPlanView";

import { objectiveTextsOf, stepRowsOf } from "../lib/planDocumentRows";
import { useOpenSteps } from "./useOpenSteps";
import { useTypesetMath } from "./useTypesetMath";

/** What the plan document shows: its objectives, its step rows, and which steps are open. */
export function usePlanDocument(
  sessionPlan: SessionPlanData,
  revisingStepId: null | string | undefined,
  changedStepIds: ReadonlySet<string> | undefined,
) {
  const contentRef = useRef<HTMLDivElement | null>(null);
  const open = useOpenSteps(sessionPlan.steps.map((step) => step.step_id));
  useTypesetMath(contentRef, sessionPlan);

  return {
    contentRef,
    objectives: objectiveTextsOf(sessionPlan),
    rows: stepRowsOf(sessionPlan.steps, revisingStepId, changedStepIds),
    isOpen: open.isOpen,
    setStep: open.setStep,
    toggleAll: () => open.setAll(!open.allOpen),
    toggleAllLabel: open.allOpen ? "Collapse all" : "Expand all",
  };
}
