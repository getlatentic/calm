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

export type SubjectTeacher = { user_id: string; name: string };

/** ``name`` is the course, such as "JSS1 Mathematics"; ``subject`` is the subject, "Mathematics". */
export type ClassSubject = { course_id: string; name: string; subject: string; teachers: SubjectTeacher[] };

export type WorkspaceClass = {
  class_id: string;
  name: string;
  grade_level_id: string;
  /** The grade's name, such as "JSS1". */
  grade: string;
  subjects: ClassSubject[];
};

/** A workspace's classes and who teaches each subject; its owner assigns the teachers. */
export type WorkspaceTeaching = { classes: WorkspaceClass[]; can_change: boolean };

export const getTeaching = (id: string) => apiFetch<WorkspaceTeaching>(`/workspaces/${id}/teaching`);

export const renameClass = (id: string, classId: string, name: string) =>
  apiFetch<void>(`/workspaces/${id}/classes/${classId}`, { method: "PATCH", body: JSON.stringify({ name }) });

export type Assignment = { classId: string; courseId: string; userId: string; teaches: boolean };

export const setTeaching = (id: string, { classId, courseId, userId, teaches }: Assignment) =>
  apiFetch<WorkspaceTeaching>(
    `/workspaces/${id}/classes/${classId}/subjects/${courseId}/teachers/${userId}`,
    { method: teaches ? "PUT" : "DELETE" },
  );
