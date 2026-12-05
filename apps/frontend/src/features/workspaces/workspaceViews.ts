import type { InvitePreview, Workspace, WorkspacePlugins } from "./api";

/** What the invitation page shows under its heading. */
export type InvitePageView = { kind: "checking" } | { kind: "signedOut" } | { kind: "signedIn" };

export function resolveInvitePage(input: { isLoading: boolean; signedIn: boolean }): InvitePageView {
  if (input.isLoading) return { kind: "checking" };
  return { kind: input.signedIn ? "signedIn" : "signedOut" };
}

/** What a signed-in person sees of one invitation. */
export type InvitationView =
  | { kind: "missing"; error: unknown }
  | { kind: "loading" }
  | { kind: "open"; invite: InvitePreview }
  | { kind: "closed"; invite: InvitePreview; status: Exclude<InvitePreview["status"], "pending"> };

export function resolveInvitation(input: {
  isError: boolean;
  error: unknown;
  invite: InvitePreview | undefined;
}): InvitationView {
  if (input.isError) return { kind: "missing", error: input.error };
  if (!input.invite) return { kind: "loading" };
  if (input.invite.status === "pending") return { kind: "open", invite: input.invite };
  return { kind: "closed", invite: input.invite, status: input.invite.status };
}

/** What the members block shows. */
export type MembersView =
  | { kind: "failed" }
  | { kind: "loading" }
  | { kind: "members"; workspace: Workspace; owner: boolean };

export function resolveMembersView(input: { isError: boolean; workspace: Workspace | undefined }): MembersView {
  if (input.isError) return { kind: "failed" };
  if (!input.workspace) return { kind: "loading" };
  return { kind: "members", workspace: input.workspace, owner: input.workspace.role === "owner" };
}

/** What the plugin list shows. */
export type PluginsView =
  | { kind: "failed" }
  | { kind: "loading" }
  | { kind: "empty" }
  | { kind: "plugins"; list: WorkspacePlugins };

export function resolvePluginsView(input: { isError: boolean; plugins: WorkspacePlugins | undefined }): PluginsView {
  if (!input.plugins) return { kind: input.isError ? "failed" : "loading" };
  if (input.plugins.plugins.length === 0) return { kind: "empty" };
  return { kind: "plugins", list: input.plugins };
}
