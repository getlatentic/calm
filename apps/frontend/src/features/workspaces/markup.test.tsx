import type { ReactElement, ReactNode } from "react";

// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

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
  Link: ({ href, children, className }: { children: ReactNode; className?: string; href: string }) => (
    <a className={className} href={href}>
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

const OWN = {
  id: "w1",
  name: "Ada's classes",
  role: "owner",
  members: [
    { user_id: "u1", name: "Ada Obi", email: "ada@example.org", role: "owner", joined_at: "" },
    { user_id: "u2", name: "Bisi", email: null, role: "teacher", joined_at: "" },
  ],
  invites: [
    {
      id: "i1",
      email: "chidi@example.org",
      invited_by: "Ada",
      created_at: "2026-11-03",
      expires_at: "2026-11-17T12:00:00Z",
      emailed: true,
    },
  ],
};

async function markupOf(ui: ReactElement, ready?: () => Promise<unknown>) {
  const view = render(ui, { wrapper });
  await ready?.();
  const html = view.container.innerHTML;
  view.unmount();
  return html;
}

it("members: owner, teacher, failed", async () => {
  api.getWorkspace.mockResolvedValue(OWN);
  const ownerHtml = await markupOf(<WorkspaceMembers workspaceId="w1" />, () => screen.findByText("Open invitations"));
  api.getWorkspace.mockResolvedValue({ ...OWN, role: "teacher" });
  const teacherHtml = await markupOf(<WorkspaceMembers workspaceId="w2" />, () => screen.findByText("Ada Obi"));
  api.getWorkspace.mockRejectedValue(new Error("x"));
  const failedHtml = await markupOf(<WorkspaceMembers workspaceId="w3" />, () =>
    screen.findByText("The workspace did not load. Refresh to try again.", {}, { timeout: 12000 }),
  );
  expect([ownerHtml, teacherHtml, failedHtml]).toMatchSnapshot();
}, 20000);

const gold = (teachers: { name: string; user_id: string }[]) => ({
  class_id: "cl-gold",
  name: "JSS1 Gold",
  grade_level_id: "g1",
  grade: "JSS1",
  subjects: [{ course_id: "c-eng", name: "JSS1 English", subject: "English", teachers }],
});

it("classes: owner, teacher, empty", async () => {
  const members = OWN.members as never;
  api.getTeaching.mockResolvedValue({
    classes: [gold([{ user_id: "u1", name: "Ada Obi" }]), { ...gold([]), class_id: "x2", name: "JSS1 Blue" }],
    can_change: true,
  });
  const ownerHtml = await markupOf(<WorkspaceClassList members={members} workspaceId="w1" />, () =>
    screen.findAllByText("Subjects"),
  );
  api.getTeaching.mockResolvedValue({
    classes: [gold([{ user_id: "u1", name: "Ada Obi" }]), { ...gold([]), class_id: "x2" }],
    can_change: false,
  });
  const teacherHtml = await markupOf(<WorkspaceClassList members={members} workspaceId="w2" />, () =>
    screen.findAllByText("Subjects"),
  );
  api.getTeaching.mockResolvedValue({ classes: [], can_change: true });
  const emptyHtml = await markupOf(<WorkspaceClassList members={members} workspaceId="w3" />, () =>
    screen.findByText("No class yet."),
  );
  expect([ownerHtml, teacherHtml, emptyHtml]).toMatchSnapshot();
});

it("plugins: owner, teacher", async () => {
  const plugin = { folder: "flashcards", description: "Flashcards.", version: "1", adds: ["Flashcards"] };
  api.getWorkspacePlugins.mockResolvedValue({
    plugins: [
      { ...plugin, added: false },
      { ...plugin, folder: "b", adds: [], added: true },
    ],
    can_change: true,
  });
  const ownerHtml = await markupOf(<WorkspacePluginList workspaceId="w1" />, () => screen.findByText("Flashcards"));
  api.getWorkspacePlugins.mockResolvedValue({ plugins: [{ ...plugin, added: false }], can_change: false });
  const teacherHtml = await markupOf(<WorkspacePluginList workspaceId="w2" />, () => screen.findByText("Not added"));
  expect([ownerHtml, teacherHtml]).toMatchSnapshot();
});

it("invite page: signed out, pending, closed", async () => {
  me.role = "anonymous";
  const signedOutHtml = await markupOf(<InvitePage />);
  me.role = "teacher";
  api.getInvite.mockResolvedValue({
    workspace: "Ada's classes",
    invited_by: "Ada",
    email: "b@x.org",
    status: "pending",
  });
  const pendingHtml = await markupOf(<InvitePage />, () => screen.findByText("Join workspace"));
  api.getInvite.mockResolvedValue({
    workspace: "Ada's classes",
    invited_by: "Ada",
    email: "b@x.org",
    status: "expired",
  });
  const closedHtml = await markupOf(<InvitePage />, () => screen.findByText(/expired/));
  expect([signedOutHtml, pendingHtml, closedHtml]).toMatchSnapshot();
});
