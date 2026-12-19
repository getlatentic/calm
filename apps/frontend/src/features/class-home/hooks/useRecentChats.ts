import { useQuery } from "@tanstack/react-query";

import { listRecentChats, recentChatsKey } from "@/features/lesson-chat/api/lessonChats";
import { useNow } from "@/shared/hooks/useNow";

import { type RecentChatRow, recentChatRows } from "../lib/recentChatRows";

/** The rows of the teacher's `limit` most recent chats; none while they load or when there are none. */
export function useRecentChats(limit: number): RecentChatRow[] {
  const now = useNow();
  const chats = useQuery({ queryKey: [...recentChatsKey, limit], queryFn: () => listRecentChats(limit) });
  return recentChatRows(chats.data ?? [], now);
}
