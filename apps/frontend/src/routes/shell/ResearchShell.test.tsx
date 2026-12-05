import type { ReactNode } from "react";

// @vitest-environment jsdom
import { fireEvent, render, screen, within } from "@testing-library/react";
import { appendFileSync } from "node:fs";
import { MemoryRouter, useLocation } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";

import { ResearchShell } from "./ResearchShell";

type Actor = {
  is_research_manager?: boolean;
  name: string;
  password_change_required?: boolean;
  role: string;
};

const state = vi.hoisted(() => ({
  actor: undefined as unknown,
  loading: false,
  refresh: vi.fn(),
  endSession: vi.fn(() => Promise.resolve()),
}));

vi.mock("@/shared/hooks/useAuthMe", () => ({
  useAuthMe: () => ({ data: state.actor, isLoading: state.loading }),
  useRefreshAuthMe: () => state.refresh,
}));
vi.mock("@/shared/auth/signOut", () => ({ signOut: state.endSession }));
vi.mock("@/features/student/pages/ChangePasswordPage", () => ({
  default: () => <p>choose a password</p>,
}));
vi.mock("@/features/class-setup/NeedsAClass", () => ({
  NeedsAClass: ({ children }: { children: ReactNode }) => (
    <div data-needs-a-class data-testid="needs-a-class">
      {children}
    </div>
  ),
}));
vi.mock("@/shared/components/layouts/ResearchManagerGate", () => ({
  ResearchManagerGate: ({ children }: { children: ReactNode }) => (
    <div data-gate data-testid="gate">
      {children}
    </div>
  ),
}));
vi.mock("@/shared/components/layouts/ResearchRoleGuard", () => ({
  ResearchRoleGuard: ({ children }: { children: ReactNode }) => (
    <div data-guard data-testid="guard">
      {children}
    </div>
  ),
}));
vi.mock("@/features/teaching-workspace/components/TeacherShell", () => ({
  TeacherShell: (props: { children: ReactNode; frame: string; session: string; userMenu: ReactNode }) => (
    <div data-teacher-shell data-frame={props.frame} data-session={props.session} data-testid="teacher-shell">
      <div data-user-menu data-testid="user-menu">
        {props.userMenu}
      </div>
      {props.children}
    </div>
  ),
}));
vi.mock("@/shared/components/layouts/NavUser", () => ({
  NavUser: ({ actor, onSignOut, settingsHref }: { actor: Actor; onSignOut: () => void; settingsHref: string }) => (
    <button data-settings={settingsHref} type="button" onClick={onSignOut}>
      nav user {actor.name}
    </button>
  ),
}));
vi.mock("@/shared/components/layouts/UserMenu", () => ({
  UserMenu: ({ actor, onSignOut }: { actor: Actor; onSignOut: () => void }) => (
    <button type="button" onClick={onSignOut}>
      user menu {actor.name}
    </button>
  ),
}));

const MANAGER: Actor = { role: "research_manager", name: "Ada", is_research_manager: true };
const TEACHER: Actor = { role: "teacher", name: "Bisi" };
const ADMIN: Actor = { role: "admin", name: "Chi" };

beforeEach(() => {
  state.actor = MANAGER;
  state.loading = false;
  state.refresh.mockClear();
  state.endSession.mockClear();
});

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>;
}

function shell(path: string) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <ResearchShell>
        <p>the page</p>
      </ResearchShell>
      <Where />
    </MemoryRouter>
  );
}

/** The shell's markup, written to MARKUP_OUT when set so a refactor can be diffed against it. */
function markup(name: string, container: HTMLElement): string {
  const html = container.innerHTML;
  if (process.env.MARKUP_OUT) {
    appendFileSync(process.env.MARKUP_OUT, `## ${name}\n${html}\n`);
  }
  return html;
}

const activeTabs = () =>
  screen
    .queryAllByRole("link")
    .filter((link) => link.className.includes("border-primary"))
    .map((link) => link.textContent);

it("gives a learner on their starting password the page to change it, and nothing else", () => {
  state.actor = { role: "student", name: "Dayo", password_change_required: true };
  const { container } = render(shell("/app/home"));
  markup("change password", container);
  expect(screen.getByText("choose a password")).toBeTruthy();
  expect(screen.queryByText("the page")).toBeNull();
});

it("puts the password page before the immersive packet and the teacher frame", () => {
  state.actor = { role: "student", name: "Dayo", password_change_required: true };
  render(shell("/research/rater/h1/p1"));
  expect(screen.getByText("choose a password")).toBeTruthy();
});

it("shows a rater packet edge to edge, gated and guarded", () => {
  const { container } = render(shell("/research/rater/h2/packet-1"));
  markup("immersive packet", container);
  expect(within(screen.getByTestId("gate")).getByTestId("guard").textContent).toBe("the page");
  expect(screen.queryByRole("link")).toBeNull();
});

it("keeps the rater's list page in the research frame, not the immersive one", () => {
  render(shell("/research/rater/h1"));
  expect(screen.getByRole("link", { name: "Studies" })).toBeTruthy();
});

it("frames a teacher page in the teacher's shell, with the person's menu and a class needed", () => {
  state.actor = TEACHER;
  const { container } = render(shell("/app/lessons"));
  markup("teacher path", container);
  const frame = screen.getByTestId("teacher-shell");
  expect(frame.getAttribute("data-session")).toBe("signed-in");
  expect(frame.getAttribute("data-frame")).toBe("panel");
  expect(screen.getByRole("button", { name: "nav user Bisi" }).getAttribute("data-settings")).toBe("/app/settings");
  expect(within(screen.getByTestId("needs-a-class")).getByText("the page").tagName).toBe("P");
});

it("frames the bare teacher home too", () => {
  state.actor = TEACHER;
  render(shell("/app"));
  expect(screen.getByTestId("teacher-shell")).toBeTruthy();
});

it("draws the teacher frame with no menu while the person loads, and while signed out", () => {
  state.actor = undefined;
  state.loading = true;
  const { container, unmount } = render(shell("/app/learners"));
  markup("teacher path, loading", container);
  expect(screen.getByTestId("teacher-shell").getAttribute("data-session")).toBe("loading");
  expect(screen.getByTestId("user-menu").textContent).toBe("");
  unmount();

  state.loading = false;
  state.actor = { role: "anonymous", name: "" };
  const view = render(shell("/app/learners"));
  markup("teacher path, signed out", view.container);
  expect(screen.getByTestId("teacher-shell").getAttribute("data-session")).toBe("signed-out");
});

it("draws an admin's tools in the teacher frame, without asking for a class", () => {
  state.actor = ADMIN;
  const { container } = render(shell("/admin/users"));
  markup("admin tool, admin", container);
  expect(screen.getByTestId("teacher-shell")).toBeTruthy();
  expect(screen.queryByTestId("needs-a-class")).toBeNull();
});

it("draws an admin page in the teacher frame while the person loads, so it does not jump", () => {
  state.actor = undefined;
  state.loading = true;
  const { container } = render(shell("/admin/ops"));
  markup("admin tool, loading", container);
  expect(screen.getByTestId("teacher-shell").getAttribute("data-session")).toBe("loading");
});

it("keeps an admin page in the research frame for anyone who is not an admin", () => {
  state.actor = MANAGER;
  const { container } = render(shell("/admin/schools"));
  markup("admin tool, manager", container);
  expect(screen.queryByTestId("teacher-shell")).toBeNull();
  expect(screen.getByRole("link", { name: "Setup" }).className).toContain("border-primary");
});

it("shows a research manager the five tabs with the one owning the page lit", () => {
  const { container } = render(shell("/research/experiments/e1"));
  markup("research, manager", container);
  const tabs = screen.getAllByRole("link").map((link) => link.textContent);
  expect(tabs.slice(-5)).toEqual(["Studies", "Experiments", "Setup", "Plugins", "Ops"]);
  expect(activeTabs()).toEqual(["Experiments"]);
  expect(screen.getByRole("button", { name: "user menu Ada" })).toBeTruthy();
});

it("lights Studies on the home and on a study, and no other page of the research area", () => {
  const view = render(shell("/research"));
  expect(activeTabs()).toEqual(["Studies"]);
  view.unmount();
  const utils = render(shell("/research/investigations/i1"));
  expect(activeTabs()).toEqual(["Studies"]);
  utils.unmount();
  render(shell("/research/unowned"));
  expect(activeTabs()).toEqual([]);
});

it("lights the tab whose prefix is longest", () => {
  render(shell("/admin/learners/l1"));
  expect(activeTabs()).toEqual(["Setup"]);
});

it("shows a person who is not a research manager the menu and no tabs", () => {
  state.actor = TEACHER;
  const { container } = render(shell("/research/plugins"));
  markup("research, not manager", container);
  expect(screen.queryByRole("link", { name: "Studies" })).toBeNull();
  expect(screen.getByRole("button", { name: "user menu Bisi" })).toBeTruthy();
});

it("shows a signed-out person the header and the page, without a menu", () => {
  state.actor = { role: "anonymous", name: "" };
  const { container } = render(shell("/research"));
  markup("research, signed out", container);
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(screen.getByText("the page")).toBeTruthy();
});

it("signs out, refreshes who the person is and leaves for the role-aware home", async () => {
  render(shell("/research"));
  fireEvent.click(screen.getByRole("button", { name: "user menu Ada" }));
  await vi.waitFor(() => expect(state.refresh).toHaveBeenCalled());
  expect(state.endSession).toHaveBeenCalledOnce();
  expect(screen.getByTestId("where").textContent).toBe("/app");
});

it("signs out from the teacher frame's menu the same way", async () => {
  state.actor = TEACHER;
  render(shell("/app/home"));
  fireEvent.click(screen.getByRole("button", { name: "nav user Bisi" }));
  await vi.waitFor(() => expect(state.refresh).toHaveBeenCalled());
  expect(screen.getByTestId("where").textContent).toBe("/app");
});
