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
  scheme: undefined as unknown,
  waiting: {},
  recentChats: [] as { href: string; key: string; lesson: string; title: string }[],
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
vi.mock("@/features/class-home/hooks/useRecentChats", () => ({ useRecentChats: () => state.recentChats }));
vi.mock("../hooks/useWaitingByClass", () => ({ useWaitingByClass: () => state.waiting }));
vi.mock("@/features/curriculum/hooks/useSchemeOfWork", () => ({
  useSchemeOfWork: () => ({ data: state.scheme }),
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
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
});

beforeEach(() => {
  window.localStorage.setItem("calm.sidebar.list", "lessons");
  state.isLoading = false;
  state.workspaces = [WORKSPACE];
  state.currentWorkspace = WORKSPACE;
  state.role = "teacher";
  state.recentChats = [];
  state.scope = { lessonPeriodId: null, resolving: false };
  state.scheme = undefined;
  state.waiting = {};
  state.setWorkspace.mockClear();
});

const period = (id: string, number: number, title: string) => ({
  id,
  period_number: number,
  title,
  subtopic_title: null,
});
/** Week 1 is being taught; week 2 is next. */
const SCHEME = {
  current_week_number: 1,
  weeks: [
    {
      id: "w1",
      week_number: 1,
      title: "Fractions",
      starts_on: null,
      lesson_periods: [period("P1", 1, "Fractions"), period("P2", 2, "Ordering fractions")],
    },
    { id: "w2", week_number: 2, title: "Decimals", starts_on: null, lesson_periods: [period("P3", 1, "Decimals")] },
  ],
};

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

const SIDEBAR_WRAPPER_CONTENT =
  /^<div[^>]*data-slot="sidebar-wrapper"[^>]*>([\s\S]*)<\/div><output[^>]*>[^<]*<\/output>$/;

/** The sidebar's markup, written to MARKUP_OUT when set so a refactor can be diffed against it. */
function markup(name: string, container: HTMLElement): string {
  const html = (SIDEBAR_WRAPPER_CONTENT.exec(container.innerHTML)?.[1] ?? "")
    .replace(/id="[^"]*"/g, 'id=""')
    .replace(/aria-controls="[^"]*"/g, "");
  if (process.env.MARKUP_OUT) {
    appendFileSync(process.env.MARKUP_OUT, `## ${name}\n${html}\n`);
  }
  return html;
}

it("shows nothing while the classes load", () => {
  state.isLoading = true;
  const { container } = render(tree("/app/chat"));
  expect(markup("loading", container)).toBe("");
});

it("shows nothing for a teacher with no class", () => {
  state.currentWorkspace = null;
  const { container } = render(tree("/app/chat"));
  expect(markup("no class, teacher", container)).toBe("");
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
  expect(markup("resolving, no last lesson", container)).toBe("");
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
  expect(screen.queryByText("This week")).toBeNull();
  expect(screen.queryByText(/Mathematics/)).toBeNull();
  expect(screen.queryByText("Other classes")).toBeNull();
  expect(screen.queryByText("Administration")).toBeNull();
});

it("lists this week's lessons, other classes and, for an admin, the admin pages", () => {
  state.role = "admin";
  state.workspaces = [WORKSPACE, ENGLISH, SECOND_TERM];
  state.waiting = { W2: 2 };
  state.scheme = SCHEME;
  const { container } = render(tree("/app/chat"));
  markup("class full", container);
  expect(screen.getByText("This week")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Ordering fractions" }).getAttribute("href")).toBe("/app/lessons/P2/chats");
  expect(screen.getByText("Other classes")).toBeTruthy();
  expect(screen.getByRole("button", { name: /JSS1 · English/ }).parentElement?.textContent).toContain("2");
  expect(screen.queryByRole("button", { name: /Second Term/ })).toBeNull();
  expect(screen.getByText("Administration")).toBeTruthy();
});

it("keeps the class around a lesson's chat, with the lesson as the open row", () => {
  state.scope = { lessonPeriodId: "P1", resolving: false };
  state.scheme = SCHEME;
  const { container } = render(tree("/app/lessons/P1/chats/c1"));
  markup("in chat", container);
  expect(screen.queryByTestId("lesson-sidebar")).toBeNull();
  expect(screen.getByRole("link", { name: "Fractions" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: "Ordering fractions" }).getAttribute("aria-current")).toBeNull();
  expect(screen.getByRole("link", { name: "Lessons" }).getAttribute("aria-current")).toBeNull();
});

it("lists the open lesson's week by its number when it is not the week being taught", () => {
  state.scope = { lessonPeriodId: "P3", resolving: false };
  state.scheme = SCHEME;
  render(tree("/app/lessons/P3/chats/c2"));
  expect(screen.getByText("Week 2")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Decimals" }).getAttribute("aria-current")).toBe("page");
});

it("lists the week chosen on Home", () => {
  state.scheme = SCHEME;
  render(tree("/app/chat?week=2"));
  expect(screen.getByText("Week 2")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Decimals" })).toBeTruthy();
});

it("lists the first week when the term has no week being taught", () => {
  state.scheme = { ...SCHEME, current_week_number: null };
  render(tree("/app/chat"));
  expect(screen.getByText("Week 1")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Fractions" })).toBeTruthy();
});

it("keeps the class around a chat while its lesson is found", () => {
  state.scope = { lessonPeriodId: null, resolving: true };
  const { container } = render(tree("/app/lessons/P1/chats/c9"));
  markup("in chat, resolving", container);
  expect(screen.getByRole("link", { name: "Lessons" })).toBeTruthy();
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

it("lists the recent chats under the pages, the open chat marked, when chats are the listing", () => {
  window.localStorage.setItem("calm.sidebar.list", "chats");
  state.scheme = SCHEME;
  state.recentChats = [
    { key: "a", title: "Slides for Monday", lesson: "Fractions", href: "/app/lessons/L1/chats/a" },
    { key: "b", title: "Class test", lesson: "Decimals", href: "/app/lessons/L2/chats/b" },
  ];
  render(tree("/app/lessons/L2/chats/b"));
  expect(screen.getByRole("link", { name: "Class test · Decimals" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: "Slides for Monday · Fractions" }).getAttribute("aria-current")).toBeNull();
  expect(screen.queryByText("This week")).toBeNull();
});

it("says there are no chats yet when chats are the listing and there are none", () => {
  window.localStorage.setItem("calm.sidebar.list", "chats");
  render(tree("/app/chat"));
  expect(screen.getByText("No chats yet")).toBeTruthy();
});

it("switches between the chats and the week's lessons, and keeps the choice", () => {
  window.localStorage.setItem("calm.sidebar.list", "chats");
  state.scheme = SCHEME;
  render(tree("/app/chat"));
  expect(screen.queryByText("This week")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Lessons" }));
  expect(screen.getByText("This week")).toBeTruthy();
  expect(window.localStorage.getItem("calm.sidebar.list")).toBe("lessons");

  fireEvent.click(screen.getByRole("button", { name: "Chats" }));
  expect(screen.queryByText("This week")).toBeNull();
  expect(window.localStorage.getItem("calm.sidebar.list")).toBe("chats");
});
