import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";

import { ChatLayout } from "../components/ChatLayout";
import { MaterialPane } from "../components/MaterialPane";
import { MaterialComposer, MaterialThread } from "../components/MaterialThread";
import { useMaterialChat } from "../hooks/useMaterialChat";
import { paneStatus } from "../lib/chatViews";

/**
 * ``/app/lessons/:id/chat/:type``: a lesson's chat with the agent about one material made from its
 * approved plan, the material beside it on a wide screen and a tap away on a phone.
 */
export function MaterialChatPage({ lessonPeriodId, type }: { lessonPeriodId: string; type: string }) {
  const chat = useMaterialChat(lessonPeriodId, type);

  const layout = {
    chat: { thread: <MaterialThread chat={chat} />, composer: <MaterialComposer chat={chat} /> },
    pane: {
      content: <MaterialPane chat={chat} />,
      label: chat.label,
      status: paneStatus(chat.phase, chat.approved, "Making"),
    },
    arriving: false,
  };

  if (chat.isLoading) {
    return <PageSkeleton className="p-6" label="Opening the chat" />;
  }
  return <ChatLayout {...layout} />;
}
