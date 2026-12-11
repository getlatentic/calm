import { useShowPane } from "@/features/agent-chat/components/ChatLayout";
import { ChatTranscript } from "@/features/content-chat/ChatTranscript";
import { ContentSkeleton } from "@/shared/components/loading/LoadingSkeletons";

import type { useLessonChat } from "../hooks/useLessonChat";
import type { Material } from "../lib/attachments";

import { chatState } from "../lib/chatState";

type LessonChat = ReturnType<typeof useLessonChat>;

/** What the chat's links to materials need: a way to open one, and how much there is of each. */
type ThreadActions = {
  /** Open a material beside the chat, at a version. */
  onOpen: (contentId: string, version: null | number) => void;
  sizeOf: (contentId: string) => null | string;
};

/** What is said in a lesson chat, with links to each material the agent made. */
export function LessonThread({
  chat,
  materials,
  actions,
}: {
  actions: ThreadActions;
  chat: LessonChat;
  materials: readonly Material[];
}) {
  const showPane = useShowPane();
  const nameOf = (contentId: string) => materials.find((m) => m.contentId === contentId)?.label;
  const open = (contentId: string, version: null | number) => {
    actions.onOpen(contentId, version);
    showPane?.();
  };
  const state = chatState(chat);
  if (state === "reading") {
    return <ContentSkeleton className="p-4" label="Reading the chat" lines={4} />;
  }
  if (state === "empty") {
    return null;
  }
  return (
    <ChatTranscript
      activity="status"
      content={{ nameOf, onOpen: open, sizeOf: actions.sizeOf }}
      queued={chat.queued}
      transcript={chat.transcript}
    />
  );
}
