import { useState } from "react";

import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";

import { ChatLayout } from "../components/ChatLayout";
import { MaterialComposer, MaterialThread } from "../components/MaterialThread";
import { MaterialPane } from "../components/MaterialPane";
import { useMaterialChat } from "../hooks/useMaterialChat";
import { readAsk } from "../lib/chatRequest";

/**
 * ``/app/lessons/:id/chat/:type``: a lesson's chat with the agent about one material made from its
 * approved plan, the material beside it on a wide screen and a tap away on a phone.
 */
export function MaterialChatPage({ lessonPeriodId, type }: { lessonPeriodId: string; type: string }) {
  const chat = useMaterialChat(lessonPeriodId, type);
  const [arriving] = useState(() => readAsk(lessonPeriodId, type)?.start === true);

  if (chat.isLoading) return <PageSkeleton label="Opening the chat" className="p-6" />;
  const what = chat.label.toLowerCase();
  return (
    <ChatLayout
      thread={<MaterialThread chat={chat} />}
      composer={<MaterialComposer chat={chat} />}
      pane={<MaterialPane chat={chat} />}
      paneLabel={chat.label}
      view={chat.phase === "writing" ? `Watch the ${what} being made` : chat.phase === "done" ? `View the ${what}` : null}
      arriving={arriving}
    />
  );
}
