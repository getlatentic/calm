import type { useLastChange } from "../hooks/useLastChange";
import type { useManualEdit } from "../hooks/useManualEdit";
import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";
import type { usePlanInteraction } from "../hooks/usePlanInteraction";

import { LessonPlanManualEditor } from "./LessonPlanManualEditor";
import { PlanDocument } from "./PlanDocument";

/** The plan's middle column: the editor while it is being edited, otherwise the document. */
export function PlanBody({
  plan,
  lastChange,
  interaction,
  manualEdit,
}: {
  interaction: ReturnType<typeof usePlanInteraction>;
  lastChange: ReturnType<typeof useLastChange>;
  manualEdit: ReturnType<typeof useManualEdit>;
  plan: PlanGenerationResponse;
}) {
  if (interaction.editing) {
    const saveError = manualEdit.isError ? "Couldn't save your edits." : null;
    return (
      <LessonPlanManualEditor
        error={saveError}
        isSaving={manualEdit.isPending}
        sessionPlan={plan.session_plan}
        onCancel={interaction.stopEditing}
        onSave={(next) => manualEdit.mutate(next, { onSuccess: interaction.stopEditing })}
      />
    );
  }
  const changedStepIds = lastChange ? new Set(lastChange.diff.steps.map((step) => step.stepId)) : undefined;
  return (
    <PlanDocument
      changedStepIds={changedStepIds}
      revisingStepId={interaction.revisingStepId}
      sessionPlan={plan.session_plan}
    />
  );
}
