import { useQuery } from "@tanstack/react-query";

import { classChatsKey, listClassChats } from "../api/classChats";

/** The open class's chats with the agent, the latest first. */
export function useClassChats(workspaceId: string | null) {
  return useQuery({
    queryKey: classChatsKey(workspaceId),
    queryFn: () => listClassChats(workspaceId as string),
    enabled: Boolean(workspaceId),
    select: (data) => data.chats,
  });
}
