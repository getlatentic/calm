import { PlanDocument } from "@/features/lesson-plan/components/PlanDocument";
import { PlanWriting } from "@/features/lesson-plan/components/PlanWriting";
import { planPath } from "@/features/lesson-plan/lib/planPaths";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/components/ui/empty";

import type { usePlanChat } from "../hooks/usePlanChat";
import { MadeHeader } from "./ChatParts";

/** The plan beside the chat: filling in as the agent writes it, then the plan to read and approve. */
export function PlanPane({ chat }: { chat: ReturnType<typeof usePlanChat> }) {
  const title = chat.lesson?.title ?? "Lesson plan";
  if (chat.phase === "writing") return <PlanWriting title={title} outline={chat.outline} />;
  if (chat.phase === "done" && chat.plan) {
    const plan = chat.plan;
    return (
      <div className="flex flex-col gap-5">
        <MadeHeader
          title={title}
          approved={chat.approved}
          approveLabel="Approve plan"
          onApprove={() => chat.approve(plan.version_id)}
          isApproving={chat.isApproving}
          canApprove
          openHref={planPath(plan.plan_id)}
        />
        <PlanDocument sessionPlan={plan.session_plan} />
      </div>
    );
  }
  const ended = chat.phase === "stopped" || chat.phase === "failed";
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>{ended ? "No plan saved" : "The plan will show here"}</EmptyTitle>
        <EmptyDescription>{ended ? "Try again from the chat." : "It fills in as the agent writes it."}</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
