import { apiFetch } from "@/shared/api/client";

type WorkspaceRole = "owner" | "teacher";

export type WorkspaceSummary = { id: string; name: string; role: WorkspaceRole };

export type Member = {
  email: null | string;
  joined_at: string;
  name: string;
  role: WorkspaceRole;
  user_id: string;
};

export type Invite = {
  created_at: string;
  email: string;
  emailed: boolean;
  expires_at: string;
  id: string;
  invited_by: string;
};

export type Workspace = WorkspaceSummary & { invites: Invite[]; members: Member[]; };

export type InviteSent = { invite: Invite; link: string };

export type InvitePreview = {
  email: string;
  invited_by: string;
  status: "accepted" | "expired" | "pending" | "revoked";
  workspace: string;
};

export const getWorkspaces = () => apiFetch<WorkspaceSummary[]>("/workspaces");

export const getWorkspace = (id: string) => apiFetch<Workspace>(`/workspaces/${id}`);

export const inviteTo = (id: string, email: string) =>
  apiFetch<InviteSent>(`/workspaces/${id}/invites`, {
    method: "POST",
    body: JSON.stringify({ email }),
  });

export const revokeInvite = (id: string, inviteId: string) =>
  apiFetch<undefined>(`/workspaces/${id}/invites/${inviteId}`, { method: "DELETE" });

export const removeMember = (id: string, userId: string) =>
  apiFetch<undefined>(`/workspaces/${id}/members/${userId}`, { method: "DELETE" });

export const getInvite = (token: string) =>
  apiFetch<InvitePreview>(`/invites/${encodeURIComponent(token)}`);

export const acceptInvite = (token: string) =>
  apiFetch<{ workspace_id: string }>(`/invites/${encodeURIComponent(token)}/accept`, {
    method: "POST",
  });

/** A library plugin, and whether the workspace has added it. */
export type WorkspacePlugin = {
  added: boolean;
  /** The materials it adds, by label. */
  adds: string[];
  description: string;
  folder: string;
  version: string;
};

export type WorkspacePlugins = { can_change: boolean; plugins: WorkspacePlugin[]; };

const pluginsOf = (id: string) => `/workspaces/${id}/plugins`;

export const getWorkspacePlugins = (id: string) => apiFetch<WorkspacePlugins>(pluginsOf(id));

export const addWorkspacePlugin = (id: string, folder: string) =>
  apiFetch<WorkspacePlugins>(`${pluginsOf(id)}/${encodeURIComponent(folder)}`, { method: "PUT" });

export const removeWorkspacePlugin = (id: string, folder: string) =>
  apiFetch<WorkspacePlugins>(`${pluginsOf(id)}/${encodeURIComponent(folder)}`, { method: "DELETE" });

type SubjectTeacher = { name: string; user_id: string; };

/** ``name`` is the course, such as "JSS1 Mathematics"; ``subject`` is the subject, "Mathematics". */
export type ClassSubject = { course_id: string; name: string; subject: string; teachers: SubjectTeacher[] };

export type WorkspaceClass = {
  class_id: string;
  /** The grade's name, such as "JSS1". */
  grade: string;
  grade_level_id: string;
  name: string;
  subjects: ClassSubject[];
};

/** A workspace's classes and who teaches each subject; its owner assigns the teachers. */
export type WorkspaceTeaching = { can_change: boolean; classes: WorkspaceClass[]; };

export const getTeaching = (id: string) => apiFetch<WorkspaceTeaching>(`/workspaces/${id}/teaching`);

export const renameClass = (id: string, classId: string, name: string) =>
  apiFetch<undefined>(`/workspaces/${id}/classes/${classId}`, { method: "PATCH", body: JSON.stringify({ name }) });

export type Assignment = { classId: string; courseId: string; teaches: boolean; userId: string; };

export const setTeaching = (id: string, { classId, courseId, userId, teaches }: Assignment) =>
  apiFetch<WorkspaceTeaching>(
    `/workspaces/${id}/classes/${classId}/subjects/${courseId}/teachers/${userId}`,
    { method: teaches ? "PUT" : "DELETE" },
  );
