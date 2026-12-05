import {
  ManualPlanBody,
  ManualPlanHeading,
  ManualPlanLayout,
} from "../components/ManualPlanEntryParts";
import { useManualPlanForm } from "../hooks/useManualPlanForm";
import { manualEntryLoadOf } from "../lib/manualEntryView";

/**
 * Manual lesson-plan entry (FD-01): a teacher or researcher transcribes a
 * teacher-authored plan, maps each objective to a curriculum objective, then
 * creates a draft. The lesson is fixed by the URL/experiment, so its identity is
 * shown read-only, never edited by hand.
 */
export default function ManualPlanEntryPage({
  initialSessionId = "",
  experimentId,
}: {
  initialSessionId?: string;
  experimentId?: string;
}) {
  const form = useManualPlanForm({ sessionId: initialSessionId, experimentId });
  const load = manualEntryLoadOf(form.context);
  const title = experimentId ? "Enter a teacher-authored plan" : "Write the plan by hand";

  return (
    <ManualPlanLayout>
      <ManualPlanHeading title={title} />
      <ManualPlanBody load={load} form={form} experimentId={experimentId} />
    </ManualPlanLayout>
  );
}
