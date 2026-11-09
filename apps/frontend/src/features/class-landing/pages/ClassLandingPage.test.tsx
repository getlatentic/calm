// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import { ClassLandingPage } from "./ClassLandingPage";

const state = vi.hoisted(() => ({
  setWorkspace: vi.fn(),
  lessons: { lessons: [{}, {}], todo: [{}, {}] } as { lessons: unknown[]; todo: unknown[] },
}));

const FIRST = { id: "W1", term: "First Term", class_id: "C1", subject_code: "MTH", class_name: "JSS1", subject_name: "Mathematics", term_class_subject_id: "T1" };
const SECOND = { ...FIRST, id: "W2", term: "Second Term", term_class_subject_id: "T2" };

vi.mock("@/features/teaching-workspace/context/TeachingWorkspaceContext", () => ({
  useTeachingWorkspace: () => ({ workspaces: [FIRST, SECOND], currentWorkspace: FIRST, setWorkspace: state.setWorkspace }),
}));
vi.mock("@/features/curriculum/hooks/useSchemeOfWork", () => ({
  useSchemeOfWork: () => ({
    isLoading: false,
    isError: false,
    data: {
      weeks: [
        { id: "K1", week_number: 1, title: "Fractions", lesson_periods: [{ id: "P1", period_number: 1, title: null, subtopic_title: "Meaning of fraction" }] },
        { id: "K2", week_number: 2, title: "Mixed numbers", lesson_periods: [] },
      ],
    },
  }),
}));
vi.mock("@/features/teaching-workspace/hooks/useWorkspaceLessons", () => ({ useWorkspaceLessons: () => state.lessons }));
vi.mock("@/features/pack-review/hooks/usePendingPacks", () => ({ usePendingPacks: () => ({ packs: [] }) }));
vi.mock("@/features/experiments/components/TeacherAttentionPreview", () => ({ TeacherAttentionPreview: () => null }));

afterEach(() => {
  cleanup();
  state.setWorkspace.mockClear();
});

const open = () =>
  render(
    <MemoryRouter>
      <ClassLandingPage />
    </MemoryRouter>,
  );

it("lists the weeks with how many lessons each has", () => {
  open();

  expect(screen.getByText("Wk 1")).toBeTruthy();
  expect(screen.getByText("1 lesson")).toBeTruthy();
  expect(screen.getByText("0 lessons")).toBeTruthy();
});

it("opens a week to its lessons, each with a button to open the lesson", () => {
  open();

  fireEvent.click(screen.getByRole("button", { name: /Fractions/ }));

  expect(screen.getByRole("link", { name: "Open lesson" }).getAttribute("href")).toBe("/research/teacher/lessons/P1");
});

it("tells a class with nothing planned to open a week and then a lesson", () => {
  open();

  expect(screen.getByText("Open a week, then open a lesson to start planning.")).toBeTruthy();
});

it("says nothing of planning once a lesson has a plan", () => {
  state.lessons = { lessons: [{}, {}], todo: [{}] };
  open();

  expect(screen.queryByText(/start planning/)).toBeNull();
  state.lessons = { lessons: [{}, {}], todo: [{}, {}] };
});

it("switches to another term of the same class", () => {
  open();

  fireEvent.change(screen.getByLabelText("Term"), { target: { value: "W2" } });

  expect(state.setWorkspace).toHaveBeenCalledWith(SECOND);
});
