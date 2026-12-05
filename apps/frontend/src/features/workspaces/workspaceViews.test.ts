import { describe, expect, it } from "vitest";

import type { InvitePreview, Workspace, WorkspacePlugins } from "./api";

import { resolveInvitation, resolveInvitePage, resolveMembersView, resolvePluginsView } from "./workspaceViews";

const invite = (status: InvitePreview["status"]): InvitePreview => ({
  workspace: "w",
  invited_by: "a",
  email: "b@c.d",
  status,
});

describe("resolveInvitePage", () => {
  it("waits for the sign-in check, then splits on being signed in", () => {
    expect(resolveInvitePage({ isLoading: true, signedIn: true }).kind).toBe("checking");
    expect(resolveInvitePage({ isLoading: false, signedIn: true }).kind).toBe("signedIn");
    expect(resolveInvitePage({ isLoading: false, signedIn: false }).kind).toBe("signedOut");
  });
});

describe("resolveInvitation", () => {
  it("reports a failed lookup before anything else", () => {
    expect(resolveInvitation({ isError: true, error: "x", invite: invite("pending") }).kind).toBe("missing");
  });

  it("loads until the preview arrives", () => {
    expect(resolveInvitation({ isError: false, error: null, invite: undefined }).kind).toBe("loading");
  });

  it("opens a pending invitation and closes the others with their status", () => {
    expect(resolveInvitation({ isError: false, error: null, invite: invite("pending") }).kind).toBe("open");
    const closed = resolveInvitation({ isError: false, error: null, invite: invite("revoked") });
    expect(closed.kind === "closed" && closed.status).toBe("revoked");
  });
});

describe("resolveMembersView", () => {
  it("fails, loads, or names the owner", () => {
    const workspace = { role: "owner" } as Workspace;
    expect(resolveMembersView({ isError: true, workspace }).kind).toBe("failed");
    expect(resolveMembersView({ isError: false, workspace: undefined }).kind).toBe("loading");
    expect(resolveMembersView({ isError: false, workspace })).toEqual({ kind: "members", workspace, owner: true });
    expect(resolveMembersView({ isError: false, workspace: { role: "teacher" } as Workspace })).toMatchObject({
      owner: false,
    });
  });
});

describe("resolvePluginsView", () => {
  it("shows an error only when nothing is held", () => {
    expect(resolvePluginsView({ isError: true, plugins: undefined }).kind).toBe("failed");
    expect(resolvePluginsView({ isError: false, plugins: undefined }).kind).toBe("loading");
  });

  it("is empty with no plugins and lists otherwise", () => {
    expect(resolvePluginsView({ isError: false, plugins: { plugins: [], can_change: true } }).kind).toBe("empty");
    const list = { plugins: [{ folder: "f" }], can_change: false } as WorkspacePlugins;
    expect(resolvePluginsView({ isError: true, plugins: list })).toEqual({ kind: "plugins", list });
  });
});
