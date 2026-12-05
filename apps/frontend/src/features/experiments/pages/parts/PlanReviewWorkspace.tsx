import { assertNever } from "@/shared/lib/assertNever";
import { ContentChat } from "@/features/content-chat/ContentChat";
import { LessonPlanManualEditor } from "@/features/lesson-plan/components/LessonPlanManualEditor";
import { SessionPlanView } from "@/features/lesson-plan/components/SessionPlanView";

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
  planId: string;
  isAccepted: boolean;
  plan: ReadyPlanData;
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
        experimentId={experimentId}
        isAccepted={isAccepted}
        accepting={review.accepting}
        onAccept={review.accept}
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
  planId: string;
  isAccepted: boolean;
}) {
  const review = usePlanReview(experimentId, planId);
  const view = resolvePlanReview(review.planData, review.editing);

  switch (view.kind) {
    case "loading":
      return <LoadingPanel label="Loading draft plan" />;
    case "editing":
      return (
        <Panel className="space-y-4">
          <EditorHeader />
          <LessonPlanManualEditor
            sessionPlan={view.plan.session_plan}
            isSaving={review.saving}
            error={review.saveError}
            onSave={review.saveEdits}
            onCancel={review.stopEditing}
          />
        </Panel>
      );
    case "reviewing":
      return (
        <ReviewingPlan
          experimentId={experimentId}
          planId={planId}
          isAccepted={isAccepted}
          plan={view.plan}
          review={review}
        />
      );
    default:
      return assertNever(view);
  }
}
