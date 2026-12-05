import { apiFetch } from "@/shared/api/client";

/** A lesson she talked to the agent about. `about` names what, the most recent first. */
export type ClassChat = {
  about: { label: string; type: string; }[];
  last_at: string;
  lesson_period_id: string;
  title: string;
  week: number;
};

export const classChatsKey = (workspaceId: null | string) => ["classChats", workspaceId] as const;

export const listClassChats = (workspaceId: string): Promise<{ chats: ClassChat[] }> =>
  apiFetch<{ chats: ClassChat[] }>(`/teaching/workspaces/${encodeURIComponent(workspaceId)}/chats`);
