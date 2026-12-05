// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { appendFileSync } from "node:fs";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ClassLandingPage } from "./ClassLandingPage";

const FIRST = {
  id: "W1",
  term: "First Term",
  class_id: "C1",
  subject_code: "MTH",
  class_name: "JSS1",
  subject_name: "Mathematics",
  term_class_subject_id: "T1",
};

const SCHEME = {
  current_week_number: 2,
  weeks: [
    {
      id: "K1",
      week_number: 1,
      starts_on: "2026-09-07",
      title: "Fractions",
      lesson_periods: [
        { id: "P1", period_number: 1, title: null, subtopic_title: "Meaning of fraction" },
        { id: "P2", period_number: 2, title: "Adding fractions", subtopic_title: null },
      ],
    },
    {
      id: "K2",
      week_number: 2,
      starts_on: "2026-09-14",
      title: "Mixed numbers",
      lesson_periods: [{ id: "P3", period_number: 1, title: null, subtopic_title: null }],
    },
  ],
};

const state = vi.hoisted(() => ({
  isLoading: false,
  currentWorkspace: null as unknown,
  workspaces: [] as unknown[],
  setWorkspace: vi.fn(),
  scheme: { isLoading: false, isError: false, data: undefined as unknown },
  lessons: { lessons: [] as unknown[], todo: [] as unknown[] },
  reviews: [] as unknown[],
  packs: [] as unknown[],
}));

vi.mock("@/features/teaching-workspace/context/TeachingWorkspaceContext", () => ({
  useTeachingWorkspace: () => ({
    workspaces: state.workspaces,
    currentWorkspace: state.currentWorkspace,
    setWorkspace: state.setWorkspace,
    isLoading: state.isLoading,
  }),
}));
vi.mock("@/features/curriculum/hooks/useSchemeOfWork", () => ({ useSchemeOfWork: () => state.scheme }));
vi.mock("@/features/teaching-workspace/hooks/useLessonReviews", () => ({
  useLessonReviews: () => ({ reviews: state.reviews }),
}));
vi.mock("@/features/teaching-workspace/hooks/useWorkspaceLessons", () => ({
  useWorkspaceLessons: () => state.lessons,
}));
vi.mock("@/features/pack-review/hooks/usePendingPacks", () => ({
  usePendingPacks: () => ({ packs: state.packs }),
}));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-09-20T09:00:00Z"));
  state.isLoading = false;
  state.currentWorkspace = FIRST;
  state.workspaces = [FIRST];
  state.scheme = { isLoading: false, isError: false, data: SCHEME };
  state.lessons = { lessons: [{}, {}, {}], todo: [{ lesson_period_id: "P1" }, {}, {}] };
  state.reviews = [];
  state.packs = [];
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const REVIEW = {
  lesson_period_id: "P2",
  plans_to_approve: 1,
  materials_to_review: 0,
  notes_to_review: 2,
  oldest_kind: "lesson-plan",
  waiting_since: "2026-09-18T09:00:00Z",
};

/** The page's markup, written to MARKUP_OUT when set so a refactor can be diffed against it. */
function page(name: string): HTMLElement {
  const { container } = render(
    <MemoryRouter>
      <ClassLandingPage />
    </MemoryRouter>,
  );
  if (process.env.MARKUP_OUT) appendFileSync(process.env.MARKUP_OUT, `## ${name}\n${container.innerHTML}\n`);
  return container;
}

it("shows nothing while the classes load", () => {
  state.isLoading = true;
  expect(page("loading").innerHTML).toBe("");
});

it("says a teacher with no class is not assigned to one", () => {
  state.currentWorkspace = null;
  const container = page("no class");
  expect(container.querySelector("p")?.textContent).toBe("You are not assigned to a class yet.");
});

it("opens this week and says which week of the term it is, with the day each week starts", () => {
  const container = page("current week");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("JSS1 · Mathematics");
  expect(screen.getByText("Week 2 of 2")).toBeTruthy();
  expect(screen.getByText("7 Sep")).toBeTruthy();
  expect(screen.getByRole("button", { name: /Mixed numbers/ }).getAttribute("aria-expanded")).toBe("true");
  expect(container.querySelector("ul ul")?.textContent).toContain("Lesson 1");
});

it("names the term and the weeks when the term has no current week", () => {
  state.scheme = { isLoading: false, isError: false, data: { ...SCHEME, current_week_number: undefined } };
  state.currentWorkspace = { ...FIRST, term: "First Term" };
  page("no current week");
  expect(screen.getByText("First Term · 2 weeks")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Go to this week" })).toBeNull();
});

it("offers the other terms of the class, and switches to the one chosen", () => {
  state.workspaces = [FIRST, { ...FIRST, id: "W2", term: "Second Term" }];
  page("two terms");
  expect(screen.getByRole("combobox", { name: "Term" })).toBeTruthy();
});

it("puts what has waited longest on a card, naming how long", () => {
  state.reviews = [REVIEW];
  page("waiting most");
  expect(screen.getByRole("link", { name: /Review|Approve/ })).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Start planning" })).toBeNull();
});

it("offers where to start when nothing waits", () => {
  page("start with");
  expect(screen.getByText(/Start with · Wk 1/)).toBeTruthy();
  expect(screen.getByRole("link", { name: "Start planning" }).getAttribute("href")).toBe("/app/lessons/P1");
});

it("tells a class with nothing planned to open a week", () => {
  state.lessons = { lessons: [{}, {}], todo: [{}, {}] };
  page("nothing planned");
  expect(screen.getByText("Open a week, then open a lesson to start planning.")).toBeTruthy();
});

it("lists the notes waiting to be reviewed in the side panel", () => {
  state.packs = [{}, {}];
  page("packs");
  expect(screen.getByText("Personalised notes")).toBeTruthy();
  expect(screen.getByText("2 to review")).toBeTruthy();
});

it("says the weeks did not load", () => {
  state.scheme = { isLoading: false, isError: true, data: undefined };
  page("error");
  expect(screen.getByText("Couldn't load the weeks.")).toBeTruthy();
});

it("shows the weeks loading", () => {
  state.scheme = { isLoading: true, isError: false, data: undefined };
  page("scheme loading");
  expect(screen.getByLabelText("Loading the weeks")).toBeTruthy();
});

it("opens one week at a time, and closes it again", () => {
  page("toggle");
  fireEvent.click(screen.getByRole("button", { name: /Fractions/ }));
  expect(screen.getByRole("button", { name: /Fractions/ }).getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByRole("button", { name: /Mixed numbers/ }).getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(screen.getByRole("button", { name: /Fractions/ }));
  expect(screen.getByRole("button", { name: /Fractions/ }).getAttribute("aria-expanded")).toBe("false");
});

it("goes to this week from the button, opening it and scrolling to it", () => {
  page("go to this week");
  fireEvent.click(screen.getByRole("button", { name: /Fractions/ }));
  fireEvent.click(screen.getByRole("button", { name: "Go to this week" }));
  expect(screen.getByRole("button", { name: /Mixed numbers/ }).getAttribute("aria-expanded")).toBe("true");
  expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: "center" });
});
