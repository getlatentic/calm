import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";

import { ChatLayout } from "../components/ChatLayout";
import { PlanPane } from "../components/PlanPane";
import { PlanComposer, PlanThread } from "../components/PlanThread";
import { usePlanChat } from "../hooks/usePlanChat";
import { paneStatus } from "../lib/chatViews";

/**
 * ``/app/lessons/:id/chat``: a lesson's chat with the agent about its plan, the plan beside it on a
 * wide screen and a tap away on a phone.
 */
export function PlanChatPage({ lessonPeriodId }: { lessonPeriodId: string }) {
  const chat = usePlanChat(lessonPeriodId);

  const layout = {
    chat: { thread: <PlanThread chat={chat} />, composer: <PlanComposer chat={chat} /> },
    pane: {
      content: <PlanPane chat={chat} />,
      label: "Plan",
      status: paneStatus(chat.phase, chat.approved, "Writing"),
    },
    arriving: false,
  };

  if (chat.isLoading) {
    return <PageSkeleton className="p-6" label="Opening the chat" />;
  }
  return <ChatLayout {...layout} />;
}
