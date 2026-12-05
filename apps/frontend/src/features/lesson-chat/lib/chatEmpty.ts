import type { useLessonChat } from "../hooks/useLessonChat";

type LessonChat = ReturnType<typeof useLessonChat>;

/** Nothing has been said in the chat, and nothing is on its way. */
export const isEmptyChat = (chat: LessonChat): boolean =>
  chat.transcript.lines.length === 0 && chat.queued.length === 0 && !chat.transcript.working;
