import { LessonNoteSection } from "@/features/content/components/LessonNoteSection";
import { SessionPlanView } from "@/features/lesson-plan/components/SessionPlanView";
import { usePlanVersion } from "@/features/lesson-plan/hooks/usePlanVersion";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { assertNever } from "@/shared/lib/assertNever";

import { MessagePage } from "./parts/MessagePage";
import { PlanPreviewHeader, PlanPreviewLayout } from "./parts/PlanPreviewParts";
import { MutedText, NoticeTitle, TextLink } from "./parts/Text";
import { useLessonPlanPreview } from "./useLessonPlanPreview";

type ReadyLessonPlanProps = {
  exporting: boolean;
  onExport: () => void;
  plan: NonNullable<ReturnType<typeof usePlanVersion>["data"]>;
  planVersionId: string;
};

function ReadyLessonPlan({ planVersionId, plan, exporting, onExport }: ReadyLessonPlanProps) {
  const versionId = plan.version_id ?? planVersionId;
  return (
    <PlanPreviewLayout>
      <PlanPreviewHeader exporting={exporting} versionId={versionId} onExport={onExport} />
      <SessionPlanView sessionPlan={plan.session_plan} />
      <LessonNoteSection planVersionId={planVersionId} steps={plan.session_plan.steps} />
    </PlanPreviewLayout>
  );
}

/**
 * Researcher-facing READ-ONLY preview of the lesson plan attached to an
 * experiment. Resolves the experiment's `plan_version_id`, fetches the plan
 * via the existing lesson-plan endpoint, and renders it with `SessionPlanView`
 * — the same component the teacher edit page uses, just without the edit
 * affordances around it.
 */
export function LessonPlanPreviewPage({ experimentId }: { experimentId: string }) {
  const { view, exporting, exportPdf } = useLessonPlanPreview(experimentId);

  switch (view.kind) {
    case "loading":
      return (
        <MessagePage>
          <ContentSkeleton label="Loading lesson plan" />
        </MessagePage>
      );
    case "noExperiment":
      return (
        <MessagePage>
          <MutedText>Experiment not found.</MutedText>
        </MessagePage>
      );
    case "noPlan":
      return (
        <MessagePage spaced>
          <NoticeTitle>No lesson plan attached</NoticeTitle>
          <MutedText>This experiment doesn&apos;t reference a lesson-plan version yet.</MutedText>
        </MessagePage>
      );
    case "planFailed":
      return (
        <MessagePage spaced>
          <NoticeTitle>Couldn&apos;t load the lesson plan</NoticeTitle>
          <MutedText>Plan version: {view.planVersionId}</MutedText>
          <TextLink href={`/research/experiments/${experimentId}`}>Back to Overview</TextLink>
        </MessagePage>
      );
    case "ready":
      return (
        <ReadyLessonPlan
          exporting={exporting}
          plan={view.plan}
          planVersionId={view.planVersionId}
          onExport={exportPdf}
        />
      );
    default:
      return assertNever(view);
  }
}
