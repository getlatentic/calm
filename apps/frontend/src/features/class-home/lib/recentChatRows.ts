import type { RecentChat } from "@/features/lesson-chat/api/lessonChats";

import { lessonChatsPath } from "@/features/agent-chat/lib/chatPaths";
import { ago } from "@/features/lesson-chat/lib/chatList";

export type RecentChatRow = { detail: string; href: string; key: string; lesson: string; title: string };

/** Which lesson a chat is about, as the teacher knows it: its title, else its week and place in it. */
const lessonLabel = (chat: RecentChat): string =>
  chat.lesson_title ?? `Week ${chat.week_number}, lesson ${chat.period_number}`;

/** The recent chats as rows to open: the chat's name, and which lesson and when. */
export function recentChatRows(chats: readonly RecentChat[], now: number): RecentChatRow[] {
  return chats.map((chat) => ({
    key: chat.chat_id,
    title: chat.title,
    lesson: lessonLabel(chat),
    detail: `${lessonLabel(chat)} · ${chat.working ? "working now" : ago(chat.last_at, now)}`,
    href: lessonChatsPath(chat.lesson_id, chat.chat_id),
  }));
}
