import { apiFetch } from "@/shared/api/client";

/** A lesson she talked to the agent about. `about` names what, the most recent first. */
export type ClassChat = {
  lesson_period_id: string;
  title: string;
  week: number;
  about: { type: string; label: string }[];
  last_at: string;
};

export const classChatsKey = (workspaceId: string | null) => ["classChats", workspaceId] as const;

export const listClassChats = (workspaceId: string): Promise<{ chats: ClassChat[] }> =>
  apiFetch<{ chats: ClassChat[] }>(`/teaching/workspaces/${encodeURIComponent(workspaceId)}/chats`);
