import { useState } from "react";

import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";

import { ChatLayout } from "../components/ChatLayout";
import { PlanComposer, PlanThread } from "../components/PlanThread";
import { PlanPane } from "../components/PlanPane";
import { usePlanChat } from "../hooks/usePlanChat";
import { readAsk } from "../lib/chatRequest";
import { paneStatus } from "../lib/chatViews";

/**
 * ``/app/lessons/:id/chat``: a lesson's chat with the agent about its plan, the plan beside it on a
 * wide screen and a tap away on a phone.
 */
export function PlanChatPage({ lessonPeriodId }: { lessonPeriodId: string }) {
  const chat = usePlanChat(lessonPeriodId);
  // Read once: she has just asked on Home, so the chat arrives with motion.
  const [arriving] = useState(() => readAsk(lessonPeriodId)?.start === true);

  const layout = {
    thread: <PlanThread chat={chat} />,
    composer: <PlanComposer chat={chat} />,
    pane: <PlanPane chat={chat} />,
    paneLabel: "Plan",
    paneStatus: paneStatus(chat.phase, chat.approved, "Writing"),
    arriving,
  };

  if (chat.isLoading) return <PageSkeleton label="Opening the chat" className="p-6" />;
  return <ChatLayout {...layout} />;
}
