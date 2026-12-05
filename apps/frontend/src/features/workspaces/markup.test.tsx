// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import InvitePage from "./InvitePage";
import { WorkspaceClassList } from "./WorkspaceClassList";
import { WorkspaceMembers } from "./WorkspaceMembers";
import { WorkspacePluginList } from "./WorkspacePluginList";

const api = vi.hoisted(() => ({
  getWorkspaces: vi.fn(),
  getWorkspace: vi.fn(),
  inviteTo: vi.fn(),
  revokeInvite: vi.fn(),
  removeMember: vi.fn(),
  getTeaching: vi.fn(),
  setTeaching: vi.fn(),
  renameClass: vi.fn(),
  getWorkspacePlugins: vi.fn(),
  addWorkspacePlugin: vi.fn(),
  removeWorkspacePlugin: vi.fn(),
  getInvite: vi.fn(),
  acceptInvite: vi.fn(),
}));
const me = vi.hoisted(() => ({ role: "teacher" }));
vi.mock("./api", () => api);
vi.mock("@/features/teaching-workspace/context/TeachingWorkspaceContext", () => ({
  useTeachingWorkspace: () => ({ workspaces: [], currentWorkspace: null, setWorkspace: vi.fn() }),
}));
vi.mock("@/shared/router", () => ({
  Link: ({ href, children, className }: { href: string; children: ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ token: "tok" }),
}));
vi.mock("@/shared/hooks/useAuthMe", () => ({
  useAuthMe: () => ({ data: me, isLoading: false }),
  useRefreshAuthMe: () => vi.fn(),
}));
vi.mock("@/features/home/hooks/useGoogleSignIn", () => ({
  useGoogleSignIn: () => ({ signIn: vi.fn(), busy: false }),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
);
beforeEach(() => {
  vi.clearAllMocks();
  me.role = "teacher";
});
afterEach(cleanup);

const OWN = {
  id: "w1",
  name: "Ada's classes",
  role: "owner",
  members: [
    { user_id: "u1", name: "Ada Obi", email: "ada@example.org", role: "owner", joined_at: "" },
    { user_id: "u2", name: "Bisi", email: null, role: "teacher", joined_at: "" },
  ],
  invites: [
    { id: "i1", email: "chidi@example.org", invited_by: "Ada", created_at: "2026-11-03", expires_at: "2026-11-17T12:00:00Z", emailed: true },
  ],
};

it("members: owner, teacher, failed", async () => {
  api.getWorkspace.mockResolvedValue(OWN);
  const owner = render(<WorkspaceMembers workspaceId="w1" />, { wrapper });
  await screen.findByText("Open invitations");
  const ownerHtml = owner.container.innerHTML;
  cleanup();
  api.getWorkspace.mockResolvedValue({ ...OWN, role: "teacher" });
  const teacher = render(<WorkspaceMembers workspaceId="w2" />, { wrapper });
  await screen.findByText("Ada Obi");
  const teacherHtml = teacher.container.innerHTML;
  cleanup();
  api.getWorkspace.mockRejectedValue(new Error("x"));
  const failed = render(<WorkspaceMembers workspaceId="w3" />, { wrapper });
  await screen.findByRole("alert", {}, { timeout: 5000 }).catch(() => null);
  await waitFor(() => expect(failed.container.innerHTML).not.toBe(""), { timeout: 5000 }).catch(() => null);
  expect([ownerHtml, teacherHtml, failed.container.innerHTML]).toMatchSnapshot();
}, 15000);

const gold = (teachers: { user_id: string; name: string }[]) => ({
  class_id: "cl-gold",
  name: "JSS1 Gold",
  grade_level_id: "g1",
  grade: "JSS1",
  subjects: [{ course_id: "c-eng", name: "JSS1 English", subject: "English", teachers }],
});

it("classes: owner, teacher, empty", async () => {
  const members = OWN.members as never;
  api.getTeaching.mockResolvedValue({ classes: [gold([{ user_id: "u1", name: "Ada Obi" }]), { ...gold([]), class_id: "x2", name: "JSS1 Blue" }], can_change: true });
  const owner = render(<WorkspaceClassList workspaceId="w1" members={members} />, { wrapper });
  await screen.findAllByText("Subjects");
  const ownerHtml = owner.container.innerHTML;
  cleanup();
  api.getTeaching.mockResolvedValue({ classes: [gold([{ user_id: "u1", name: "Ada Obi" }]), { ...gold([]), class_id: "x2" }], can_change: false });
  const teacher = render(<WorkspaceClassList workspaceId="w2" members={members} />, { wrapper });
  await screen.findAllByText("Subjects");
  const teacherHtml = teacher.container.innerHTML;
  cleanup();
  api.getTeaching.mockResolvedValue({ classes: [], can_change: true });
  const empty = render(<WorkspaceClassList workspaceId="w3" members={members} />, { wrapper });
  await screen.findByText("No class yet.");
  expect([ownerHtml, teacherHtml, empty.container.innerHTML]).toMatchSnapshot();
});

it("plugins: owner, teacher", async () => {
  const plugin = { folder: "flashcards", description: "Flashcards.", version: "1", adds: ["Flashcards"] };
  api.getWorkspacePlugins.mockResolvedValue({ plugins: [{ ...plugin, added: false }, { ...plugin, folder: "b", adds: [], added: true }], can_change: true });
  const owner = render(<WorkspacePluginList workspaceId="w1" />, { wrapper });
  await screen.findByText("Flashcards");
  const ownerHtml = owner.container.innerHTML;
  cleanup();
  api.getWorkspacePlugins.mockResolvedValue({ plugins: [{ ...plugin, added: false }], can_change: false });
  const teacher = render(<WorkspacePluginList workspaceId="w2" />, { wrapper });
  await screen.findByText("Not added");
  expect([ownerHtml, teacher.container.innerHTML]).toMatchSnapshot();
});

it("invite page: signed out, pending, closed", async () => {
  me.role = "anonymous";
  const out = render(<InvitePage />, { wrapper }).container.innerHTML;
  cleanup();
  me.role = "teacher";
  api.getInvite.mockResolvedValue({ workspace: "Ada's classes", invited_by: "Ada", email: "b@x.org", status: "pending" });
  const pending = render(<InvitePage />, { wrapper });
  await screen.findByText("Join workspace");
  const pendingHtml = pending.container.innerHTML;
  cleanup();
  api.getInvite.mockResolvedValue({ workspace: "Ada's classes", invited_by: "Ada", email: "b@x.org", status: "expired" });
  const closed = render(<InvitePage />, { wrapper });
  await screen.findByText(/expired/);
  expect([out, pendingHtml, closed.container.innerHTML]).toMatchSnapshot();
});
