import { Stack } from "@/shared/components/ui/Layout";

import type { useManualPlanDraft } from "../hooks/useManualPlanDraft";
import { EditorSection } from "./EditorParts";
import { FieldLabel } from "./ManualFields";
import { ObjectiveFields } from "./ObjectiveFields";
import { StepEditor } from "./StepEditor";
import { StringListField } from "./StringListField";

type Draft = ReturnType<typeof useManualPlanDraft>;

export function ObjectivesSection({ draft }: { draft: Draft }) {
  return (
    <EditorSection>
      <FieldLabel>Objectives</FieldLabel>
      <ObjectiveFields objectives={draft.objectives} onText={draft.setObjectiveText} />
    </EditorSection>
  );
}

export function StepsSection({ draft }: { draft: Draft }) {
  return (
    <EditorSection ruled>
      <FieldLabel>Steps</FieldLabel>
      <Stack gap={4}>
        {draft.stepRows.map(({ step, index, number, isEdited }) => (
          <StepEditor
            key={step.step_id}
            row={{ step, number, isEdited }}
            onChange={(change) => draft.setStep(index, change)}
            onActivity={(activityIndex, what) => draft.setActivity(index, activityIndex, what)}
          />
        ))}
      </Stack>
    </EditorSection>
  );
}

/** Entry behaviour, instructional materials and references, each a list of lines to edit. */
export function PlanListSections({ draft }: { draft: Draft }) {
  return (
    <>
      <StringListField
        ruled
        label="Entry behaviour"
        items={draft.entryBehaviour}
        onChange={(items) => draft.setList("entry_behaviour", items)}
      />
      <StringListField
        ruled
        label="Instructional materials"
        items={draft.instructionalMaterials}
        onChange={(items) => draft.setList("instructional_materials", items)}
      />
      <StringListField
        ruled
        label="References"
        items={draft.references}
        onChange={(items) => draft.setList("references", items)}
      />
    </>
  );
}
