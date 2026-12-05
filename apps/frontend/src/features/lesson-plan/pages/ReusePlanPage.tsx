import { Button } from "@/shared/components/ui/button";
import { ButtonRow } from "@/shared/components/ui/ButtonRow";
import { BackLink, NarrowPage, PageTitle } from "@/shared/components/ui/NarrowPage";

import { PlanSourcePicker } from "../components/PlanSourcePicker";
import { ReuseFeedback } from "../components/ReuseFeedback";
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
        subtitle="Choose a plan that already exists. It keeps its steps and its objectives' wording, and you read it through and accept it as with any plan."
        title="Reuse an existing plan"
      />
      <PlanSourcePicker onChange={form.pickSource} />
      <ReuseFeedback
        chosen={form.chosen}
        failure={form.failure}
        pending={form.pending}
        onChoose={form.chooseCurriculum}
      />
      <ButtonRow>
        <Button disabled={form.notReady} isLoading={form.isSubmitting} onClick={form.submit}>
          Reuse this plan
        </Button>
      </ButtonRow>
    </NarrowPage>
  );
}
