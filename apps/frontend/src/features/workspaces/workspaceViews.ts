import type { InvitePreview, Workspace, WorkspacePlugins } from "./api";

/** What the invitation page shows under its heading. */
export type InvitePageView = { kind: "checking" } | { kind: "signedIn" } | { kind: "signedOut" };

export function resolveInvitePage(input: { isLoading: boolean; signedIn: boolean }): InvitePageView {
  if (input.isLoading) {
    return { kind: "checking" };
  }
  return { kind: input.signedIn ? "signedIn" : "signedOut" };
}

/** What a signed-in person sees of one invitation. */
export type InvitationView =
  | { error: unknown; kind: "missing" }
  | { invite: InvitePreview; kind: "closed"; status: Exclude<InvitePreview["status"], "pending"> }
  | { invite: InvitePreview; kind: "open" }
  | { kind: "loading" };

export function resolveInvitation(input: {
  error: unknown;
  invite: InvitePreview | undefined;
  isError: boolean;
}): InvitationView {
  if (input.isError) {
    return { kind: "missing", error: input.error };
  }
  if (!input.invite) {
    return { kind: "loading" };
  }
  if (input.invite.status === "pending") {
    return { kind: "open", invite: input.invite };
  }
  return { kind: "closed", invite: input.invite, status: input.invite.status };
}

/** What the members block shows. */
export type MembersView =
  { kind: "failed" } | { kind: "loading" } | { kind: "members"; owner: boolean; workspace: Workspace };

export function resolveMembersView(input: { isError: boolean; workspace: undefined | Workspace }): MembersView {
  if (input.isError) {
    return { kind: "failed" };
  }
  if (!input.workspace) {
    return { kind: "loading" };
  }
  return { kind: "members", workspace: input.workspace, owner: input.workspace.role === "owner" };
}

/** What the plugin list shows. */
export type PluginsView =
  { kind: "empty" } | { kind: "failed" } | { kind: "loading" } | { kind: "plugins"; list: WorkspacePlugins };

export function resolvePluginsView(input: { isError: boolean; plugins: undefined | WorkspacePlugins }): PluginsView {
  if (!input.plugins) {
    return { kind: input.isError ? "failed" : "loading" };
  }
  if (input.plugins.plugins.length === 0) {
    return { kind: "empty" };
  }
  return { kind: "plugins", list: input.plugins };
}
