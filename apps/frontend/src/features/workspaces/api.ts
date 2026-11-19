import { apiFetch } from "@/shared/api/client";

export type WorkspaceRole = "owner" | "teacher";

export type WorkspaceSummary = { id: string; name: string; role: WorkspaceRole };

export type Member = {
  user_id: string;
  name: string;
  email: string | null;
  role: WorkspaceRole;
  joined_at: string;
};

export type Invite = {
  id: string;
  email: string;
  invited_by: string;
  created_at: string;
  expires_at: string;
  emailed: boolean;
};

export type Workspace = WorkspaceSummary & { members: Member[]; invites: Invite[] };

export type InviteSent = { invite: Invite; link: string };

export type InvitePreview = {
  workspace: string;
  invited_by: string;
  email: string;
  status: "pending" | "accepted" | "revoked" | "expired";
};

export const getWorkspaces = () => apiFetch<WorkspaceSummary[]>("/workspaces");

export const getWorkspace = (id: string) => apiFetch<Workspace>(`/workspaces/${id}`);

export const inviteTo = (id: string, email: string) =>
  apiFetch<InviteSent>(`/workspaces/${id}/invites`, {
    method: "POST",
    body: JSON.stringify({ email }),
  });

export const revokeInvite = (id: string, inviteId: string) =>
  apiFetch<void>(`/workspaces/${id}/invites/${inviteId}`, { method: "DELETE" });

export const removeMember = (id: string, userId: string) =>
  apiFetch<void>(`/workspaces/${id}/members/${userId}`, { method: "DELETE" });

export const getInvite = (token: string) =>
  apiFetch<InvitePreview>(`/invites/${encodeURIComponent(token)}`);

export const acceptInvite = (token: string) =>
  apiFetch<{ workspace_id: string }>(`/invites/${encodeURIComponent(token)}/accept`, {
    method: "POST",
  });

/** A library plugin, and whether the workspace has added it. */
export type WorkspacePlugin = {
  folder: string;
  description: string;
  version: string;
  /** The materials it adds, by label. */
  adds: string[];
  added: boolean;
};

export type WorkspacePlugins = { plugins: WorkspacePlugin[]; can_change: boolean };

const pluginsOf = (id: string) => `/workspaces/${id}/plugins`;

export const getWorkspacePlugins = (id: string) => apiFetch<WorkspacePlugins>(pluginsOf(id));

export const addWorkspacePlugin = (id: string, folder: string) =>
  apiFetch<WorkspacePlugins>(`${pluginsOf(id)}/${encodeURIComponent(folder)}`, { method: "PUT" });

export const removeWorkspacePlugin = (id: string, folder: string) =>
  apiFetch<WorkspacePlugins>(`${pluginsOf(id)}/${encodeURIComponent(folder)}`, { method: "DELETE" });
