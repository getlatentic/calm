import type { ChatHighlight } from "@/features/content-chat/chatApi";

import { ContentConversation } from "@/features/content-chat/ContentChat";
import { CreationsInProgress } from "@/features/lesson-home/components/CreationsInProgress";
import { LessonConversations } from "@/features/lesson-home/components/LessonConversations";
import { Stack } from "@/shared/components/ui/Layout";

import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";

/** The words the teacher pointed at in the plan, and how the chat hears of them and of its own work. */
export type Pointing = {
  highlight: ChatHighlight | null;
  onClearHighlight: () => void;
  onSent: (pointed: ChatHighlight | null) => void;
  onWorkingChange: (working: boolean) => void;
};

/** The agent beside the plan: what it is making, the chat that changes the plan, and the lesson's other chats. */
export function PlanAgentColumn({
  plan,
  approved,
  pointing,
}: {
  approved: boolean;
  plan: PlanGenerationResponse;
  pointing: Pointing;
}) {
  return (
    <Stack gap={4}>
      {approved && <CreationsInProgress planVersionId={plan.version_id} />}
      <ContentConversation open contentId={plan.plan_id} {...pointing} />
      {plan.session_id && (
        <LessonConversations lessonPeriodId={plan.session_id} />
      )}
    </Stack>
  );
}
