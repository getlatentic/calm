import { useQuery } from "@tanstack/react-query";

import { listRecentChats, recentChatsKey } from "@/features/lesson-chat/api/lessonChats";
import { useNow } from "@/shared/hooks/useNow";

import { type RecentChatRow, recentChatRows } from "../lib/recentChatRows";

const SHOWN = 5;

/** The rows of the teacher's most recent chats; none while they load or when there are none. */
export function useRecentChats(): RecentChatRow[] {
  const now = useNow();
  const chats = useQuery({ queryKey: recentChatsKey, queryFn: () => listRecentChats(SHOWN) });
  return recentChatRows(chats.data ?? [], now);
}
