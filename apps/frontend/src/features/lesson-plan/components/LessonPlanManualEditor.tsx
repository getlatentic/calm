import { ErrorText } from "@/shared/components/ui/Text";

import type { EditableSessionPlan } from "../api/manualEdit";
import { useManualPlanDraft } from "../hooks/useManualPlanDraft";
import { EditingNotice, EditorLayout } from "./EditorParts";
import { ManualEditorFooter } from "./ManualEditorFooter";
import { ObjectivesSection, PlanListSections, StepsSection } from "./ManualEditorSections";

/**
 * Manual editor for the *text* of a lesson plan: objectives, entry behaviour, instructional
 * materials, references, and for each step its title, minutes, what the teacher and the students
 * do, and its content. Deliberately does NOT expose the structured blocks (worked examples,
 * practice, KC types): they carry strict cross-field validators, so steering them is left to the
 * agent. Curriculum objectives stay read-only (curriculum-bound).
 *
 * Holds a local draft; Save hands the full edited plan back to the parent, which persists it as
 * a new version.
 */
export function LessonPlanManualEditor({
  sessionPlan,
  onSave,
  onCancel,
  isSaving,
  error,
}: {
  sessionPlan: EditableSessionPlan;
  onSave: (next: EditableSessionPlan) => void;
  onCancel: () => void;
  isSaving: boolean;
  error?: string | null;
}) {
  const draft = useManualPlanDraft(sessionPlan);
  return (
    <EditorLayout>
      <EditingNotice>Editing. Saving makes a new version.</EditingNotice>
      <ObjectivesSection draft={draft} />
      <StepsSection draft={draft} />
      <PlanListSections draft={draft} />
      {error && <ErrorText>{error}</ErrorText>}
      <ManualEditorFooter
        status={draft.changeLine}
        noChanges={draft.noChanges}
        isSaving={isSaving}
        onCancel={onCancel}
        onSave={() => onSave(draft.plan)}
      />
    </EditorLayout>
  );
}
