import { useState } from "react";

import type { EditableSessionPlan } from "../api/manualEdit";
import type { Objective, Step } from "../components/editorTypes";

import { changeLine, stepRowsOf, withActivityText, withObjectiveText, withStepChange } from "../lib/manualDraft";
import { changeCount, editedStepIds } from "../lib/planEdits";

export type PlanListKey = "entry_behaviour" | "instructional_materials" | "references";

/** The teacher's working copy of a plan, how it differs from the saved plan, and the edits that change it. */
export function useManualPlanDraft(sessionPlan: EditableSessionPlan) {
  const [draft, setDraft] = useState<EditableSessionPlan>(() => structuredClone(sessionPlan));
  const objectives = (draft.lesson_plan_objectives ?? []) as Objective[];
  const steps = (draft.steps ?? []) as unknown as Step[];
  const changes = changeCount(sessionPlan, draft);

  const patch = (next: Partial<EditableSessionPlan>) => setDraft((current) => ({ ...current, ...next }));
  const setStep = (index: number, change: Partial<Step>) =>
    patch({ steps: withStepChange(steps, index, change) } as unknown as Partial<EditableSessionPlan>);

  return {
    plan: draft,
    objectives,
    stepRows: stepRowsOf(steps, new Set(editedStepIds(sessionPlan, draft))),
    entryBehaviour: draft.entry_behaviour ?? [],
    instructionalMaterials: draft.instructional_materials ?? [],
    references: draft.references ?? [],
    changeLine: changeLine(changes),
    noChanges: changes === 0,
    setStep,
    setObjectiveText: (index: number, text: string) =>
      patch({ lesson_plan_objectives: withObjectiveText(objectives, index, text) } as Partial<EditableSessionPlan>),
    setActivity: (stepIndex: number, activityIndex: number, what: string) =>
      setStep(stepIndex, { activities: withActivityText(steps[stepIndex].activities, activityIndex, what) }),
    setList: (key: PlanListKey, items: string[]) => patch({ [key]: items }),
  };
}
