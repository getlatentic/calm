// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { appendFileSync } from "node:fs";
import { MemoryRouter, useLocation } from "react-router";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";

import { SidebarProvider } from "@/shared/components/ui/sidebar";

import { TeacherSidebar } from "./TeacherSidebar";

const WORKSPACE = {
  id: "W1",
  class_id: "C1",
  subject_code: "MTH",
  class_name: "JSS1",
  subject_name: "Mathematics",
  term: "First Term",
};
const ENGLISH = { ...WORKSPACE, id: "W2", subject_code: "ENG", subject_name: "English" };
const SECOND_TERM = { ...WORKSPACE, id: "W3", term: "Second Term" };

const state = vi.hoisted(() => ({
  isLoading: false,
  workspaces: [] as unknown[],
  currentWorkspace: null as unknown,
  setWorkspace: vi.fn(),
  role: "teacher",
  scope: { lessonPeriodId: null as unknown, resolving: false },
  chats: [] as unknown[],
  waiting: {},
}));

vi.mock("@/features/teaching-workspace/context/TeachingWorkspaceContext", () => ({
  useTeachingWorkspace: () => ({
    workspaces: state.workspaces,
    currentWorkspace: state.currentWorkspace,
    setWorkspace: state.setWorkspace,
    isLoading: state.isLoading,
  }),
}));
vi.mock("../context/TeachingWorkspaceContext", () => ({
  useTeachingWorkspace: () => ({
    workspaces: state.workspaces,
    currentWorkspace: state.currentWorkspace,
    setWorkspace: state.setWorkspace,
    isLoading: state.isLoading,
  }),
}));
vi.mock("../hooks/useLessonScope", () => ({ useLessonScope: () => state.scope }));
vi.mock("../hooks/useWaitingByClass", () => ({ useWaitingByClass: () => state.waiting }));
vi.mock("@/features/agent-chat/hooks/useClassChats", () => ({
  useClassChats: () => ({ data: state.chats }),
}));
vi.mock("@/shared/hooks/useAuthMe", () => ({
  useAuthMe: () => ({ data: state.role ? { role: state.role } : undefined }),
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: { learners: [{}, {}, {}] } }),
}));
vi.mock("@/features/learners/lib/classLearnersQuery", () => ({
  classLearnersQuery: () => ({}),
}));
vi.mock("@/features/lesson-home/components/LessonSidebar", () => ({
  LessonSidebar: ({ lessonPeriodId }: { lessonPeriodId: string }) => (
    <aside data-testid="lesson-sidebar">{lessonPeriodId}</aside>
  ),
}));

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  state.isLoading = false;
  state.workspaces = [WORKSPACE];
  state.currentWorkspace = WORKSPACE;
  state.role = "teacher";
  state.scope = { lessonPeriodId: null, resolving: false };
  state.chats = [];
  state.waiting = {};
  state.setWorkspace.mockClear();
});

const CHAT = { title: "Fractions chat", lesson_period_id: "P1", about: [{ type: "lesson-plan" }] };

function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>;
}

const tree = (path: string) => (
  <MemoryRouter initialEntries={[path]}>
    <SidebarProvider>
      <TeacherSidebar />
    </SidebarProvider>
    <Where />
  </MemoryRouter>
);

const SIDEBAR_WRAPPER_CONTENT = /^<div[^>]*data-slot="sidebar-wrapper"[^>]*>([\s\S]*)<\/div><output[^>]*>[^<]*<\/output>$/;

/** The sidebar's markup, written to MARKUP_OUT when set so a refactor can be diffed against it. */
function markup(name: string, container: HTMLElement): string {
  const html = (SIDEBAR_WRAPPER_CONTENT.exec(container.innerHTML)?.[1] ?? "").replace(/id="[^"]*"/g, 'id=""').replace(/aria-controls="[^"]*"/g, "");
  if (process.env.MARKUP_OUT) appendFileSync(process.env.MARKUP_OUT, `## ${name}\n${html}\n`);
  return html;
}


it("shows nothing while the classes load", () => {
  state.isLoading = true;
  const { container } = render(tree("/app/home"));
  expect((markup("loading", container))).toBe("");
});

it("shows nothing for a teacher with no class", () => {
  state.currentWorkspace = null;
  const { container } = render(tree("/app/home"));
  expect((markup("no class, teacher", container))).toBe("");
});

it("shows an admin with no class the admin pages, open", () => {
  state.currentWorkspace = null;
  state.role = "admin";
  const { container } = render(tree("/admin/users"));
  markup("no class, admin", container);
  expect(screen.getByRole("link", { name: "Users" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: "Admin home" }).getAttribute("aria-current")).toBeNull();
});

it("shows nothing while a lesson is found if no lesson was open before", () => {
  state.scope = { lessonPeriodId: null, resolving: true };
  const { container } = render(tree("/app/lesson-plan/X"));
  expect((markup("resolving, no last lesson", container))).toBe("");
});

it("keeps the last lesson's sidebar while the next page's lesson is found", () => {
  state.scope = { lessonPeriodId: "P1", resolving: false };
  const { container, rerender } = render(tree("/app/lessons/P1"));
  expect(screen.getByTestId("lesson-sidebar").textContent).toBe("P1");

  state.scope = { lessonPeriodId: null, resolving: true };
  rerender(tree("/app/lesson-plan/X"));
  markup("resolving, last lesson", container);
  expect(screen.getByTestId("lesson-sidebar").textContent).toBe("P1");
});

it("shows the lesson's sidebar inside a lesson", () => {
  state.scope = { lessonPeriodId: "P2", resolving: false };
  const { container } = render(tree("/app/lessons/P2"));
  markup("lesson", container);
  expect(screen.getByTestId("lesson-sidebar").textContent).toBe("P2");
});

it("shows the class's pages, with the learners counted and the open page marked", () => {
  const { container } = render(tree("/app/lesson-plan/X"));
  markup("class pages", container);
  expect(screen.getByRole("link", { name: "Lessons" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: /Learners/ }).parentElement?.textContent).toContain("3");
  expect(screen.queryByText("Chats")).toBeNull();
  expect(screen.queryByText("Other classes")).toBeNull();
  expect(screen.queryByText("Administration")).toBeNull();
});

it("lists the class's chats, other classes and, for an admin, the admin pages", () => {
  state.role = "admin";
  state.workspaces = [WORKSPACE, ENGLISH, SECOND_TERM];
  state.waiting = { W2: 2 };
  state.chats = [CHAT];
  const { container } = render(tree("/app/home"));
  markup("class full", container);
  expect(screen.getByText("Chats")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Fractions chat" }).getAttribute("href")).toBe(
    "/app/lessons/P1/chat",
  );
  expect(screen.getByText("Other classes")).toBeTruthy();
  expect(screen.getByRole("button", { name: /JSS1 · English/ }).parentElement?.textContent).toContain("2");
  expect(screen.queryByRole("button", { name: /Second Term/ })).toBeNull();
  expect(screen.getByText("Administration")).toBeTruthy();
});

it("keeps the class around a lesson's chat, with the chat as the open row", () => {
  state.scope = { lessonPeriodId: "P1", resolving: false };
  state.chats = [CHAT];
  const { container } = render(tree("/app/lessons/P1/chat"));
  markup("in chat", container);
  expect(screen.queryByTestId("lesson-sidebar")).toBeNull();
  expect(screen.getByRole("link", { name: "Fractions chat" }).getAttribute("aria-current")).toBe(
    "page",
  );
  expect(screen.getByRole("link", { name: "Lessons" }).getAttribute("aria-current")).toBeNull();
});

it("keeps the class around a chat while its lesson is found", () => {
  state.scope = { lessonPeriodId: null, resolving: true };
  const { container } = render(tree("/app/lessons/P1/chats/c9"));
  markup("in chat, resolving", container);
  expect(screen.getByRole("link", { name: "Lessons" })).toBeTruthy();
});

it("lists at most ten chats", () => {
  state.chats = Array.from({ length: 12 }, (_, at) => ({ ...CHAT, title: `Chat ${at}`, lesson_period_id: `P${at}` }));
  render(tree("/app/home"));
  expect(screen.getByText("Chat 9")).toBeTruthy();
  expect(screen.queryByText("Chat 10")).toBeNull();
});

it("switches to another class and stays on the list page being read", () => {
  state.workspaces = [WORKSPACE, ENGLISH];
  render(tree("/app/lessons/week-3"));
  fireEvent.click(screen.getByRole("button", { name: /JSS1 · English/ }));
  expect(state.setWorkspace).toHaveBeenCalledWith(ENGLISH);
  expect(screen.getByTestId("where").textContent).toBe("/app/lessons");
});

it("switches class without moving a teacher who is not on a list page", () => {
  state.workspaces = [WORKSPACE, ENGLISH];
  render(tree("/app/learners"));
  fireEvent.click(screen.getByRole("button", { name: /JSS1 · English/ }));
  expect(state.setWorkspace).toHaveBeenCalledWith(ENGLISH);
  expect(screen.getByTestId("where").textContent).toBe("/app/learners");
});
