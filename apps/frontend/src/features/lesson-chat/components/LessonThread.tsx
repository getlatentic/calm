import { useShowPane } from "@/features/agent-chat/components/ChatLayout";
import { ChatTranscript } from "@/features/content-chat/ChatTranscript";

import type { Material } from "../lib/attachments";
import type { useLessonChat } from "../hooks/useLessonChat";

type LessonChat = ReturnType<typeof useLessonChat>;

/** Nothing has been said in the chat, and nothing is on its way. */
export const isEmpty = (chat: LessonChat): boolean =>
  chat.transcript.lines.length === 0 && chat.queued.length === 0 && !chat.transcript.working;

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
  if (isEmpty(chat)) return null;
  return (
    <ChatTranscript
      transcript={chat.transcript}
      queued={chat.queued}
      nameOf={(contentId) => materials.find((m) => m.contentId === contentId)?.label}
      onOpen={(contentId, version) => {
        onOpen(contentId, version);
        showPane?.();
      }}
    />
  );
}
