import { useState } from "react";

import { ChatLayout } from "@/features/agent-chat/components/ChatLayout";
import { ASK, DRAFT_CHAT } from "@/features/agent-chat/lib/chatPaths";
import { PageSkeleton } from "@/shared/components/loading/LoadingSkeletons";
import { useSearchParams } from "@/shared/router";

import { LessonIntro, LessonSuggestions } from "../components/LessonIntro";
import { OpenChatComposer, OpenChatHeader, OpenChatPane, OpenChatThread } from "../components/OpenChatParts";
import { useFoldSidebarBeside } from "../hooks/useFoldSidebarBeside";
import { useLessonHeading } from "../hooks/useLessonHeading";
import { useOpenChatScreen } from "../hooks/useOpenChatScreen";
import { useOpenLessonChat } from "../hooks/useOpenLessonChat";

const storedChatId = (chatId: string): null | string => (chatId === DRAFT_CHAT ? null : chatId);

/** `chatId` is null for a new chat, which is stored when its first message is sent. */
function OpenChat({ lessonId, chatId }: { chatId: null | string; lessonId: string }) {
  const screen = useOpenChatScreen(lessonId, chatId);
  const heading = useLessonHeading(lessonId);
  useFoldSidebarBeside(screen.pane.shown);
  // Read once: she has just asked from Home, so the chat arrives with motion; a reload does not.
  const asked = useSearchParams().get(ASK) !== null;
  const [arriving] = useState(asked);
  const layout = {
    chat: {
      header: <OpenChatHeader heading={heading} screen={screen} />,
      thread: <OpenChatThread screen={screen} />,
      composer: <OpenChatComposer screen={screen} />,
      intro: screen.isEmpty && <LessonIntro />,
      suggestions: screen.isEmpty && <LessonSuggestions toMake={screen.toMake} onMake={screen.make} />,
    },
    pane: {
      content: screen.pane.shown ? <OpenChatPane screen={screen} /> : undefined,
      label: "Lesson",
      status: screen.paneStatus,
    },
    arriving,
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
    return <OpenChat chatId={storedChatId(chatId)} lessonId={lessonId} />;
  }
  return <OpeningChat failed={opening.isError} />;
}
