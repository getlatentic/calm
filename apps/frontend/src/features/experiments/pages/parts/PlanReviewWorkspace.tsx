import { ContentChat } from "@/features/content-chat/ContentChat";
import { LessonPlanManualEditor } from "@/features/lesson-plan/components/LessonPlanManualEditor";
import { SessionPlanView } from "@/features/lesson-plan/components/SessionPlanView";
import { assertNever } from "@/shared/lib/assertNever";

import { resolvePlanReview, unmetRequirementsToShow } from "../planReviewView";
import { usePlanReview } from "../usePlanReview";
import { LoadingPanel } from "./LoadingPanel";
import { Panel } from "./Panel";
import {
  AcceptBar,
  EditorHeader,
  PlanToolbar,
  UnmetRequirements,
} from "./PlanReviewParts";
import { ErrorText } from "./Text";

type PlanReviewState = ReturnType<typeof usePlanReview>;
type ReadyPlanData = NonNullable<PlanReviewState["planData"]>;

type ReviewingPlanProps = {
  experimentId: string;
  isAccepted: boolean;
  plan: ReadyPlanData;
  planId: string;
  review: PlanReviewState;
};

/** The plan with the chat and edit buttons while it is open; the unmet list and the accept bar below. */
function ReviewingPlan({ experimentId, planId, isAccepted, plan, review }: ReviewingPlanProps) {
  const canRevise = !isAccepted;
  const unmet = unmetRequirementsToShow(plan.unmet_requirements, isAccepted);
  const hasUnmet = unmet.length > 0;
  const chat = (
    <ContentChat contentId={planId} highlight={review.selection} onSent={review.clearSelection} />
  );
  return (
    <div className="space-y-5">
      <Panel className="space-y-6">
        {canRevise && <PlanToolbar chat={chat} onEdit={review.startEditing} />}
        <SessionPlanView sessionPlan={plan.session_plan} />
      </Panel>

      {hasUnmet && <UnmetRequirements items={unmet} />}

      <AcceptBar
        accepting={review.accepting}
        experimentId={experimentId}
        isAccepted={isAccepted}
        onAccept={() => {
          void review.accept();
        }}
      />
      {review.acceptError && <ErrorText>{review.acceptError}</ErrorText>}
    </div>
  );
}

/**
 * The plan body and its revision loop, keyed on `planId` so a chat turn that changes the plan
 * refreshes it.
 */
export function PlanReviewWorkspace({
  experimentId,
  planId,
  isAccepted,
}: {
  experimentId: string;
  isAccepted: boolean;
  planId: string;
}) {
  const review = usePlanReview(experimentId, planId);
  const view = resolvePlanReview(review.planData, review.editing);

  switch (view.kind) {
    case "editing":
      return (
        <Panel className="space-y-4">
          <EditorHeader />
          <LessonPlanManualEditor
            error={review.saveError}
            isSaving={review.saving}
            sessionPlan={view.plan.session_plan}
            onCancel={review.stopEditing}
            onSave={(next) => {
              void review.saveEdits(next);
            }}
          />
        </Panel>
      );
    case "loading":
      return <LoadingPanel label="Loading draft plan" />;
    case "reviewing":
      return (
        <ReviewingPlan
          experimentId={experimentId}
          isAccepted={isAccepted}
          plan={view.plan}
          planId={planId}
          review={review}
        />
      );
    default:
      return assertNever(view);
  }
}
