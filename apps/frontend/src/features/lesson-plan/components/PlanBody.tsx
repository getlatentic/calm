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
  plan: PlanGenerationResponse;
  lastChange: ReturnType<typeof useLastChange>;
  interaction: ReturnType<typeof usePlanInteraction>;
  manualEdit: ReturnType<typeof useManualEdit>;
}) {
  if (interaction.editing) {
    const saveError = manualEdit.isError ? "Couldn't save your edits." : null;
    return (
      <LessonPlanManualEditor
        sessionPlan={plan.session_plan}
        isSaving={manualEdit.isPending}
        error={saveError}
        onSave={(next) => manualEdit.mutate(next, { onSuccess: interaction.stopEditing })}
        onCancel={interaction.stopEditing}
      />
    );
  }
  const changedStepIds = lastChange ? new Set(lastChange.diff.steps.map((step) => step.stepId)) : undefined;
  return (
    <PlanDocument
      sessionPlan={plan.session_plan}
      changedStepIds={changedStepIds}
      revisingStepId={interaction.revisingStepId}
    />
  );
}
