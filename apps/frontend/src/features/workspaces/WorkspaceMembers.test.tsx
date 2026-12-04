// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";

import type { Workspace } from "./api";
import { WorkspaceMembers } from "./WorkspaceMembers";

const api = vi.hoisted(() => ({
  getWorkspaces: vi.fn(),
  getWorkspace: vi.fn(),
  inviteTo: vi.fn(),
  revokeInvite: vi.fn(),
  removeMember: vi.fn(),
}));
vi.mock("./api", () => api);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const OWN: Workspace = {
  id: "w1",
  name: "Ada's classes",
  role: "owner",
  members: [
    { user_id: "u1", name: "Ada Obi", email: "ada@example.org", role: "owner", joined_at: "2026-11-01" },
    { user_id: "u2", name: "Bisi", email: "bisi@example.org", role: "teacher", joined_at: "2026-11-02" },
  ],
  invites: [
    {
      id: "i1",
      email: "chidi@example.org",
      invited_by: "Ada Obi",
      created_at: "2026-11-03",
      expires_at: "2026-11-17",
      emailed: true,
    },
  ],
};

function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

it("lets the owner invite by email, and shows the link when no email went out", async () => {
  api.getWorkspaces.mockResolvedValue([{ id: "w1", name: OWN.name, role: "owner" }]);
  api.getWorkspace.mockResolvedValue(OWN);
  api.inviteTo.mockResolvedValue({
    invite: { ...OWN.invites[0], email: "dayo@example.org", emailed: false },
    link: "http://localhost:3000/invites/tok",
  });
  render(<WorkspaceMembers workspaceId="w1" />, { wrapper });

  fireEvent.change(await screen.findByLabelText("Teacher's email"), {
    target: { value: "dayo@example.org" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Invite" }));

  expect(await screen.findByText("http://localhost:3000/invites/tok")).toBeTruthy();
  expect(screen.getByText(/Not emailed/)).toBeTruthy();
  expect(api.inviteTo).toHaveBeenCalledWith("w1", "dayo@example.org");
  expect(screen.getAllByRole("button", { name: "Remove" })).toHaveLength(1);
  expect(screen.getByText(/chidi@example.org/)).toBeTruthy();
});

it("shows a teacher who belongs, with no invite form and no remove buttons", async () => {
  api.getWorkspaces.mockResolvedValue([{ id: "w1", name: OWN.name, role: "teacher" }]);
  api.getWorkspace.mockResolvedValue({ ...OWN, role: "teacher", invites: [] });
  render(<WorkspaceMembers workspaceId="w1" />, { wrapper });

  expect(await screen.findByText("Bisi")).toBeTruthy();
  expect(screen.queryByLabelText("Teacher's email")).toBeNull();
  expect(screen.queryByRole("button", { name: "Remove" })).toBeNull();
});

it("asks before it removes a teacher, and removes only once the owner says so", async () => {
  api.getWorkspace.mockResolvedValue(OWN);
  api.removeMember.mockResolvedValue(undefined);
  render(<WorkspaceMembers workspaceId="w1" />, { wrapper });

  fireEvent.click(await screen.findByRole("button", { name: "Remove" }));
  expect(await screen.findByText(/Remove Bisi from this workspace/)).toBeTruthy();
  expect(api.removeMember).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Keep them" }));
  expect(api.removeMember).not.toHaveBeenCalled();

  fireEvent.click(await screen.findByRole("button", { name: "Remove" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Remove" }));
  await waitFor(() => expect(api.removeMember).toHaveBeenCalledWith("w1", "u2"));
});

it("shows why an invitation could not be revoked", async () => {
  api.getWorkspace.mockResolvedValue(OWN);
  api.revokeInvite.mockRejectedValue(new Error("offline"));
  render(<WorkspaceMembers workspaceId="w1" />, { wrapper });

  fireEvent.click(await screen.findByRole("button", { name: "Revoke" }));

  expect(await screen.findByText("offline")).toBeTruthy();
});
