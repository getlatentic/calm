import type { ReactElement, ReactNode } from "react";

import { LessonPlanComparePanel } from "@/features/pack-review/components/LessonPlanComparePanel";
import { useReviewLessonPlan } from "@/features/pack-review/hooks/useReviewLessonPlan";
import { assertNever } from "@/shared/lib/assertNever";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { ErrorText } from "@/shared/components/ui/Text";

import { agentNoteView, planBesideView } from "../reviewPageView";
import type { ContentItem } from "../types";
import { AgentNotice, PlanBox } from "./ReviewPageParts";

function PlanContent({ planVersionId }: { planVersionId: string }): ReactElement {
  const plan = useReviewLessonPlan(planVersionId, true);
  const view = planBesideView(plan);
  switch (view.kind) {
    case "loading":
      return <ContentSkeleton label="Loading lesson plan" />;
    case "plan":
      return <LessonPlanComparePanel plan={view.plan} />;
    case "failed":
      return <ErrorText>Couldn&apos;t load the lesson plan.</ErrorText>;
    default:
      return assertNever(view);
  }
}

/** The lesson plan the note is built from, beside the note, so the teacher can judge its fidelity. */
export function PlanBeside({ planVersionId }: { planVersionId: string }) {
  return (
    <PlanBox>
      <PlanContent planVersionId={planVersionId} />
    </PlanBox>
  );
}

/** The chat with the agent, unless the material can no longer change. */
export function AgentNote({ item, children }: { item: ContentItem; children: ReactNode }): ReactElement {
  const view = agentNoteView(item);
  switch (view.kind) {
    case "concluded":
      return <AgentNotice>This belongs to a concluded study. It can be read, and it will not change.</AgentNotice>;
    case "sent":
      return <AgentNotice>Sent to students; it can no longer be revised.</AgentNotice>;
    case "chat":
      return <>{children}</>;
    default:
      return assertNever(view);
  }
}
