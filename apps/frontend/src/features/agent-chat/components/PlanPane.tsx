import { PlanDocument } from "@/features/lesson-plan/components/PlanDocument";
import { PlanWriting } from "@/features/lesson-plan/components/PlanWriting";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/components/ui/empty";

import type { usePlanChat } from "../hooks/usePlanChat";

/** The plan beside the chat: filling in as the agent writes it, then the plan as written. */
export function PlanPane({ chat }: { chat: ReturnType<typeof usePlanChat> }) {
  if (chat.phase === "writing") {
    return <PlanWriting title={chat.lesson?.title ?? "Lesson plan"} outline={chat.outline} />;
  }
  if (chat.phase === "done" && chat.plan) {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="text-2xl font-semibold text-foreground">{chat.lesson?.title ?? "Lesson plan"}</h2>
        <PlanDocument sessionPlan={chat.plan.session_plan} />
      </div>
    );
  }
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>The plan shows here</EmptyTitle>
        <EmptyDescription>It fills in as the agent writes it.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
