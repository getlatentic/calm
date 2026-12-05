import { ContentConversation } from "@/features/content-chat/ContentChat";
import type { ChatHighlight } from "@/features/content-chat/chatApi";
import { Stack } from "@/shared/components/ui/Layout";
import { CreationsInProgress } from "@/features/lesson-home/components/CreationsInProgress";
import { LessonConversations } from "@/features/lesson-home/components/LessonConversations";

import type { PlanGenerationResponse } from "../hooks/usePlanGenerator";

/** The words the teacher pointed at in the plan, and how the chat hears of them and of its own work. */
export type Pointing = {
  highlight: ChatHighlight | null;
  onSent: (pointed: ChatHighlight | null) => void;
  onClearHighlight: () => void;
  onWorkingChange: (working: boolean) => void;
};

/** The agent beside the plan: what it is making, the chat that changes the plan, and the lesson's other chats. */
export function PlanAgentColumn({
  plan,
  approved,
  pointing,
}: {
  plan: PlanGenerationResponse;
  approved: boolean;
  pointing: Pointing;
}) {
  return (
    <Stack gap={4}>
      {approved && <CreationsInProgress planVersionId={plan.version_id} />}
      <ContentConversation contentId={plan.plan_id} open {...pointing} />
      {plan.session_id && (
        <LessonConversations lessonPeriodId={plan.session_id} />
      )}
    </Stack>
  );
}
