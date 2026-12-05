import { assertNever } from "@/shared/lib/assertNever";

import { IntroHeader } from "./parts/IntroHeader";
import { LoadingPanel } from "./parts/LoadingPanel";
import { Panel } from "./parts/Panel";
import { PlanReviewLayout } from "./parts/PlanReviewParts";
import { PlanReviewWorkspace } from "./parts/PlanReviewWorkspace";
import { MutedText, NoticeTitle } from "./parts/Text";
import { type PlanToReview, usePlanToReview } from "./usePlanToReview";

type ReadyPlan = Extract<PlanToReview, { kind: "ready" }>;

/** The editing workspace once the draft's plan id is known; a placeholder until then. */
function PlanWorkspaceOrLoading({ experimentId, plan }: { experimentId: string; plan: ReadyPlan }) {
  if (!plan.planId) {
    return <LoadingPanel label="Loading draft plan" />;
  }
  return <PlanReviewWorkspace experimentId={experimentId} isAccepted={plan.isAccepted} planId={plan.planId} />;
}

function ReadyPlanReview({ experimentId, plan }: { experimentId: string; plan: ReadyPlan }) {
  return (
    <>
      <IntroHeader eyebrow="Teacher · review &amp; refine" title={plan.heading.name}>
        <MutedText className="text-xs">{plan.heading.where}</MutedText>
        <MutedText>
          Read the draft below. Edit it directly, or ask the assistant to revise it — then accept it when you&apos;re
          satisfied and study packs begin preparing for your students.
        </MutedText>
      </IntroHeader>
      <PlanWorkspaceOrLoading experimentId={experimentId} plan={plan} />
    </>
  );
}

/**
 * Teacher's review-and-accept step for one lesson plan draft. The teacher reads the draft, edits
 * it directly or asks the assistant to revise it, then accepts it, which freezes the experiment's
 * plan at the revised head version.
 *
 * Reuses the production lesson-plan components, so the authoring loop here is the one the
 * teacher uses in production. Surfaces no research-condition terminology: to the teacher this is
 * just "your lesson plan".
 */
export function TeacherExperimentPlanReviewPage({ experimentId }: { experimentId: string }) {
  const plan = usePlanToReview(experimentId);

  switch (plan.kind) {
    case "loading":
      return (
        <PlanReviewLayout>
          <LoadingPanel label="Loading lesson" />
        </PlanReviewLayout>
      );
    case "no-draft":
      return (
        <PlanReviewLayout>
          <Panel className="space-y-2">
            <NoticeTitle>No draft to review</NoticeTitle>
            <MutedText>
              This lesson doesn&apos;t have a draft plan yet — author it from your lessons list and you&apos;ll land
              here.
            </MutedText>
          </Panel>
        </PlanReviewLayout>
      );
    case "not-found":
      return (
        <PlanReviewLayout>
          <Panel>
            <MutedText>Lesson not found.</MutedText>
          </Panel>
        </PlanReviewLayout>
      );
    case "ready":
      return (
        <PlanReviewLayout>
          <ReadyPlanReview experimentId={experimentId} plan={plan} />
        </PlanReviewLayout>
      );
    default:
      return assertNever(plan);
  }
}
