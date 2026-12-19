import type { useLessonChat } from "../hooks/useLessonChat";

type LessonChat = ReturnType<typeof useLessonChat>;

/**
 * Where a chat stands for the page: its past still on the way, nothing said yet, or under way.
 * A chat is reading until the server says its past is all sent, so a chat with history never
 * shows the empty chat's welcome first.
 */
export type ChatState = "empty" | "reading" | "started";

export function chatState(chat: LessonChat): ChatState {
  const { lines, pastLines, working } = chat.transcript;
  if (lines.length > 0 || chat.queued.length > 0 || working) {
    return "started";
  }
  return pastLines === null && !chat.drafting ? "reading" : "empty";
}
