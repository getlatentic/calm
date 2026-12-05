import { Button } from "@/shared/components/ui/button";
import { ButtonRow } from "@/shared/components/ui/ButtonRow";
import { BackLink, NarrowPage, PageTitle } from "@/shared/components/ui/NarrowPage";

import { PlanSourcePicker } from "../components/PlanSourcePicker";
import { ReuseFeedback } from "../components/ReuseFeedback";
import { ThisLesson } from "../components/ThisLesson";
import { useReuseLessonPlanPage } from "../hooks/useReuseLessonPlanPage";

/**
 * Use a plan that already exists as this lesson's plan: an approved plan of another lesson, or a
 * plan file. It keeps its steps and is saved as a draft to read through and accept.
 */
export function ReuseLessonPlanPage({
  lessonPeriodId,
}: {
  lessonPeriodId: string;
}) {
  const form = useReuseLessonPlanPage(lessonPeriodId);

  return (
    <NarrowPage>
      <BackLink href={`/app/lessons/${lessonPeriodId}`}>
        ‹ Back to the lesson
      </BackLink>
      <PageTitle
        size="sm"
        subtitle="Choose a plan that already exists. It keeps its steps and the wording of its objectives. You read it through and accept it as you would any plan."
        title="Use an existing plan"
      />
      <ThisLesson lessonPeriodId={lessonPeriodId} />
      <PlanSourcePicker exceptLessonId={lessonPeriodId} onChange={form.pickSource} />
      <ReuseFeedback
        chosen={form.chosen}
        failure={form.failure}
        pending={form.pending}
        onChoose={form.chooseCurriculum}
      />
      <ButtonRow>
        <Button disabled={form.notReady} isLoading={form.isSubmitting} onClick={form.submit}>
          Use this plan
        </Button>
      </ButtonRow>
    </NarrowPage>
  );
}
