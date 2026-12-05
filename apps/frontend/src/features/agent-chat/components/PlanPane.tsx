import type { ReactElement } from "react";

import { PlanDocument } from "@/features/lesson-plan/components/PlanDocument";
import { PlanWriting } from "@/features/lesson-plan/components/PlanWriting";
import { planPath } from "@/features/lesson-plan/lib/planPaths";
import { assertNever } from "@/shared/lib/assertNever";

import type { usePlanChat } from "../hooks/usePlanChat";

import { planPaneView } from "../lib/chatViews";
import { EmptyPane, MadePaneLayout } from "./ChatCards";
import { MadeHeader } from "./ChatParts";

/** The plan beside the chat: filling in as the agent writes it, then the plan to read and approve. */
export function PlanPane({ chat }: { chat: ReturnType<typeof usePlanChat> }): ReactElement {
  const title = chat.lesson?.title ?? "Lesson plan";
  const view = planPaneView(chat.phase, chat.plan);
  const approval = (versionId: string) => ({
    approved: chat.approved,
    label: "Approve plan",
    canApprove: true,
    isApproving: chat.isApproving,
    onApprove: () => chat.approve(versionId),
  });
  switch (view.kind) {
    case "empty":
      return <EmptyPane description={view.description} title={view.title} />;
    case "made":
      return (
        <MadePaneLayout>
          <MadeHeader approval={approval(view.plan.version_id)} openHref={planPath(view.plan.plan_id)} title={title} />
          <PlanDocument sessionPlan={view.plan.session_plan} />
        </MadePaneLayout>
      );
    case "writing":
      return <PlanWriting outline={chat.outline} title={title} />;
    default:
      return assertNever(view);
  }
}
