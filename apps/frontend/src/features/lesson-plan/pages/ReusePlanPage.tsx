import { Button } from "@/shared/components/ui/button";
import { ButtonRow } from "@/shared/components/ui/ButtonRow";
import { BackLink, NarrowPage, PageTitle } from "@/shared/components/ui/NarrowPage";

import { ReuseFeedback } from "../components/ReuseFeedback";
import { PlanSourcePicker } from "../components/PlanSourcePicker";
import { useReusePlanForm } from "../hooks/useReusePlanForm";

/**
 * Reuse a plan that already exists as this lesson's plan: an approved plan of another lesson,
 * or a plan file. The plan keeps its content and is saved as a draft to read through and accept.
 */
export function ReusePlanPage({ experimentId }: { experimentId: string }) {
  const form = useReusePlanForm(experimentId);

  return (
    <NarrowPage spacing="roomy">
      <BackLink href={`/app/experiment-plans/${experimentId}`} tone="primary">
        ← Back to the lesson
      </BackLink>
      <PageTitle
        size="sm"
        title="Reuse an existing plan"
        subtitle="Choose a plan that already exists. It keeps its steps and its objectives' wording, and you read it through and accept it as with any plan."
      />
      <PlanSourcePicker onChange={form.pickSource} />
      <ReuseFeedback
        pending={form.pending}
        chosen={form.chosen}
        onChoose={form.chooseCurriculum}
        failure={form.failure}
      />
      <ButtonRow>
        <Button isLoading={form.isSubmitting} disabled={form.notReady} onClick={form.submit}>
          Reuse this plan
        </Button>
      </ButtonRow>
    </NarrowPage>
  );
}
