// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";

import TeacherTodoPage from "./TeacherTodoPage";

const state = vi.hoisted(() => ({
  workspace: { currentWorkspace: null as unknown, isLoading: false },
  lessons: { todo: [] as unknown[], lessons: [] as unknown[], isLoading: false, isError: false },
}));
vi.mock("../context/TeachingWorkspaceContext", () => ({ useTeachingWorkspace: () => state.workspace }));
vi.mock("../hooks/useWorkspaceLessons", () => ({ useWorkspaceLessons: () => state.lessons }));

afterEach(cleanup);
const shot = () =>
  render(
    <MemoryRouter>
      <TeacherTodoPage />
    </MemoryRouter>,
  ).container.innerHTML;

const WS = { id: "w1", name: "JSS1 Gold", subject_name: "Maths" };
const lesson = (n: number, study: boolean) => ({
  lesson_period_id: `p${n}`,
  lesson_title: `Lesson ${n}`,
  under_research_study: study,
  week_number: n,
  period_number: 1,
});

it("teacher to-do states", () => {
  const out: string[] = [];
  state.workspace = { currentWorkspace: null, isLoading: false };
  state.lessons = { todo: [], lessons: [], isLoading: false, isError: true };
  out.push(shot());
  cleanup();
  state.workspace = { currentWorkspace: WS, isLoading: false };
  state.lessons = { todo: [], lessons: [], isLoading: true, isError: false };
  out.push(shot());
  cleanup();
  state.lessons = { todo: [], lessons: [lesson(1, false)], isLoading: false, isError: false };
  out.push(shot());
  cleanup();
  state.lessons = { todo: [lesson(1, true), lesson(2, false)], lessons: [lesson(1, true), lesson(2, false), lesson(3, false)], isLoading: false, isError: false };
  out.push(shot());
  expect(out).toMatchSnapshot();
});
