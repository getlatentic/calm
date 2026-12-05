import { useShowPane } from "@/features/agent-chat/components/ChatLayout";
import { ChatTranscript } from "@/features/content-chat/ChatTranscript";

import type { Material } from "../lib/attachments";
import { isEmptyChat } from "../lib/chatEmpty";
import type { useLessonChat } from "../hooks/useLessonChat";

type LessonChat = ReturnType<typeof useLessonChat>;

/** What is said in a lesson chat; before anything is, what to ask for. */
export function LessonThread({
  chat,
  materials,
  onOpen,
}: {
  chat: LessonChat;
  materials: readonly Material[];
  /** Open a material beside the chat, at a version. */
  onOpen: (contentId: string, version: number | null) => void;
}) {
  const showPane = useShowPane();
  const nameOf = (contentId: string) => materials.find((m) => m.contentId === contentId)?.label;
  const open = (contentId: string, version: number | null) => {
    onOpen(contentId, version);
    showPane?.();
  };
  if (isEmptyChat(chat)) return null;
  return (
    <ChatTranscript
      transcript={chat.transcript}
      queued={chat.queued}
      nameOf={nameOf}
      onOpen={open}
    />
  );
}
