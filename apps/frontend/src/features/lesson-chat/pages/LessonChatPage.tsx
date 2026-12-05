import { ChatLayout } from "@/features/agent-chat/components/ChatLayout";
import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";

import { LessonIntro } from "../components/LessonIntro";
import { OpenChatComposer, OpenChatPane, OpenChatThread } from "../components/OpenChatParts";
import { useOpenChatScreen } from "../hooks/useOpenChatScreen";
import { useOpenLessonChat } from "../hooks/useOpenLessonChat";

function OpenChat({ lessonId, chatId }: { chatId: string; lessonId: string }) {
  const screen = useOpenChatScreen(lessonId, chatId);
  const layout = {
    thread: <OpenChatThread screen={screen} />,
    composer: <OpenChatComposer screen={screen} />,
    pane: <OpenChatPane screen={screen} />,
    intro: screen.isEmpty && <LessonIntro toMake={screen.toMake} onMake={screen.make} />,
    paneLabel: "Materials",
    paneStatus: screen.paneStatus,
    arriving: false,
  };
  return <ChatLayout {...layout} />;
}

function OpeningChat({ failed }: { failed: boolean }) {
  if (failed) {
    return <p className="p-6 text-sm text-destructive">The chats could not be read.</p>;
  }
  return <PageSkeleton className="p-6" label="Opening the chat" />;
}

/**
 * ``/app/lessons/:id/chats`` and ``/app/lessons/:id/chats/:chatId``: a chat about the whole lesson,
 * its materials beside it on a wide screen and a tap away on a phone. Without a chat named, the
 * lesson's latest chat opens, or a first one is started.
 */
export function LessonChatPage({ lessonId, chatId }: { chatId: null | string; lessonId: string }) {
  const opening = useOpenLessonChat(lessonId, chatId);
  if (chatId !== null) {
    return <OpenChat chatId={chatId} lessonId={lessonId} />;
  }
  return <OpeningChat failed={opening.isError} />;
}
